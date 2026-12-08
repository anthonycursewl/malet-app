import { appAlert } from '@/shared/services/alerts/appAlert';
import {
    getCurrentMonthStart,
    getMonthBounds,
    getMonthLabel,
    isFutureMonth,
    isSameMonth,
    startOfMonth,
    type MonthBounds,
} from "@/components/Transactions/MonthNavigator/utils";
import { useAccountStore } from "@/shared/stores/useAccountStore";
import { useAuthStore } from "@/shared/stores/useAuthStore";
import { useWalletStore } from "@/shared/stores/useWalletStore";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, AppState } from 'react-native';

interface HistoryFetchParams {
    refresh: boolean;
    types?: string;
    deleted?: boolean;
    tags?: string;
}

export function useTransactions() {
    const { t, i18n } = useTranslation('wallet');
    const user = useAuthStore(s => s.user);
    const [firstMount, setFirstMount] = useState(true);
    const [isReady, setIsReady] = useState(false);
    const getHistoryTransactions = useWalletStore(s => s.getHistoryTransactions);
    const loadingWallet = useWalletStore(s => s.loading);
    const transactions = useWalletStore(s => s.transactions);
    const paginationTransactions = useWalletStore(s => s.paginationTransactions);

    const accounts = useAccountStore(s => s.accounts);
    const error = useAccountStore(s => s.error);
    const getAllAccountsByUserId = useAccountStore(s => s.getAllAccountsByUserId);
    const selectedAccount = useAccountStore(s => s.selectedAccount);
    const selectedAccountId = selectedAccount?.id;
    const isBalanceHidden = useAccountStore(s => s.isBalanceHidden);
    const toggleBalanceHidden = useAccountStore(s => s.toggleBalanceHidden);

    const [modalVisible, setModalVisible] = useState(false);
    const [filterModalVisible, setFilterModalVisible] = useState(false);

    // Mes seleccionado: siempre el día 1 del mes, en hora local.
    const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStart);
    // Mes actual como límite superior (no se permiten meses futuros).
    // Se recalcula al enfocar la pantalla o al volver del background para
    // que el navegador no se quede congelado si la app cruza un cambio de mes.
    const [maxMonth, setMaxMonth] = useState(getCurrentMonthStart);

    const syncMaxMonth = useCallback(() => {
        const currentMonth = getCurrentMonthStart();
        setMaxMonth(prev => (isSameMonth(prev, currentMonth) ? prev : currentMonth));
    }, []);

    useFocusEffect(
        useCallback(() => {
            syncMaxMonth();
        }, [syncMaxMonth])
    );

    useEffect(() => {
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') syncMaxMonth();
        });

        return () => subscription.remove();
    }, [syncMaxMonth]);

    const monthBounds = useMemo(() => getMonthBounds(selectedMonth), [selectedMonth]);
    const monthLabel = useMemo(() => getMonthLabel(selectedMonth), [selectedMonth, i18n.language]);
    const isCurrentMonth = useMemo(
        () => isSameMonth(selectedMonth, maxMonth),
        [selectedMonth, maxMonth],
    );

    // Pending filter state (what's shown in the modal)
    const [filterTypes, setFilterTypes] = useState<string[]>([]);
    const [filterDeleted, setFilterDeleted] = useState<boolean>(false);

    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [debouncedTags, setDebouncedTags] = useState<string | undefined>(undefined);
    const [isRefreshingData, setIsRefreshingData] = useState(false);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const fetchSeqRef = useRef(0);
    const skipTagsEffectRef = useRef(false);
    const tagsReadyRef = useRef(false);
    const latestTagsFetchRef = useRef<((tags: string | undefined) => void) | null>(null);

    const contentFadeAnim = useMemo(() => new Animated.Value(0), []);

    // Applied filter values (what's actually used in API calls)
    const appliedFiltersRef = useRef({
        types: [] as string[],
        deleted: false,
    });
    const [appliedFilterActive, setAppliedFilterActive] = useState(false);

    const handleOpenModal = useCallback(() => setModalVisible(true), []);
    const handleCloseModal = useCallback(() => setModalVisible(false), []);

    const openFilterModal = useCallback(() => {
        const a = appliedFiltersRef.current;
        setFilterTypes(a.types);
        setFilterDeleted(a.deleted);
        setFilterModalVisible(true);
    }, []);

    const closeFilterModal = useCallback(() => {
        setFilterModalVisible(false);
    }, []);

    /**
     * Único punto de salida hacia el store. Siempre recibe el rango completo
     * del mes activo: inicial, refresh, paginación, tags y filtros.
     */
    const doFetch = useCallback(async (params: HistoryFetchParams, bounds: MonthBounds) => {
        if (!selectedAccountId) return;

        const requestId = ++fetchSeqRef.current;

        setIsRefreshingData(true);
        try {
            await getHistoryTransactions(selectedAccountId, user.id, {
                refresh: params.refresh,
                types: params.types,
                deleted: params.deleted,
                tags: params.tags,
                startDate: bounds.startISO,
                endDate: bounds.endISO,
            });
        } finally {
            if (requestId === fetchSeqRef.current) {
                setIsRefreshingData(false);
            }
        }
    }, [selectedAccountId, user.id, getHistoryTransactions]);

    const resetTransactions = useCallback(() => {
        useWalletStore.setState({
            transactions: [],
            paginationTransactions: { cursor: null, take: 10, isEnd: false },
        });
    }, []);

    const fetchAppliedFilters = useCallback((refresh: boolean, tags: string | undefined, bounds: MonthBounds) => {
        const a = appliedFiltersRef.current;
        return doFetch({
            refresh,
            types: a.types.length > 0 ? a.types.join(',') : undefined,
            deleted: a.deleted,
            tags,
        }, bounds);
    }, [doFetch]);

    const handleRefresh = useCallback(async () => {
        await fetchAppliedFilters(true, debouncedTags, monthBounds);
    }, [fetchAppliedFilters, debouncedTags, monthBounds]);

    const handleEndReached = useCallback(() => {
        if (loadingWallet || paginationTransactions.isEnd) return;
        if (!selectedAccountId) return;

        // La paginación reutiliza exactamente el mismo rango mensual.
        const a = appliedFiltersRef.current;
        getHistoryTransactions(selectedAccountId, user.id, {
            refresh: false,
            types: a.types.length > 0 ? a.types.join(',') : undefined,
            deleted: a.deleted,
            tags: debouncedTags,
            startDate: monthBounds.startISO,
            endDate: monthBounds.endISO,
        });
    }, [
        loadingWallet,
        paginationTransactions.isEnd,
        selectedAccountId,
        user.id,
        getHistoryTransactions,
        debouncedTags,
        monthBounds,
    ]);

    /**
     * Cambia el mes activo. Limpia la lista/paginación y hace un único
     * refresh con el nuevo rango.
     */
    const changeMonth = useCallback(async (nextMonth: Date) => {
        const normalized = startOfMonth(nextMonth);
        if (isFutureMonth(normalized, maxMonth)) return;
        if (normalized.getTime() === selectedMonth.getTime()) return;

        setSelectedMonth(normalized);
        contentFadeAnim.setValue(0);
        resetTransactions();

        await fetchAppliedFilters(true, debouncedTags, getMonthBounds(normalized));

        Animated.timing(contentFadeAnim, {
            toValue: 1,
            duration: 250,
            useNativeDriver: true,
        }).start();
    }, [maxMonth, selectedMonth, contentFadeAnim, resetTransactions, fetchAppliedFilters, debouncedTags]);

    const goToCurrentMonth = useCallback(() => {
        changeMonth(getCurrentMonthStart());
    }, [changeMonth]);

    useEffect(() => {
        const id = setTimeout(() => setIsReady(true), 50);
        return () => {
            clearTimeout(id);
            useWalletStore.setState({ transactions: [], paginationTransactions: { cursor: null, take: 10, isEnd: false } });
        };
    }, []);

    useEffect(() => {
        if (error) {
            appAlert.alert('Malet | Error', error);
        }
    }, [error]);

    useEffect(() => {
        if (!isReady) return;
        if (accounts.length === 0) {
            getAllAccountsByUserId({ refresh: true });
        }
    }, [isReady, accounts.length, getAllAccountsByUserId]);

    useEffect(() => {
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

        debounceRef.current = setTimeout(() => {
            setDebouncedTags(selectedTags.length > 0 ? selectedTags.join(',') : undefined);
        }, 600);

        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [selectedTags]);

    // Refs sincronizados para que el efecto de tags no se re-dispare al
    // cambiar de mes ni al terminar la carga inicial.
    useEffect(() => {
        tagsReadyRef.current = isReady && !firstMount;
    }, [isReady, firstMount]);

    useEffect(() => {
        latestTagsFetchRef.current = (tags) => {
            fetchAppliedFilters(true, tags, monthBounds);
        };
    }, [fetchAppliedFilters, monthBounds]);

    // Auto-fetch cuando cambian los tags (usa los filtros aplicados desde el ref).
    useEffect(() => {
        if (skipTagsEffectRef.current) {
            skipTagsEffectRef.current = false;
            return;
        }
        if (!tagsReadyRef.current) return;

        latestTagsFetchRef.current?.(debouncedTags);
    }, [debouncedTags]);

    // Fetch inicial y al cambiar de cuenta o usuario. Vuelve siempre al mes actual.
    const activeQueryKey = `${user.id ?? ''}|${selectedAccountId ?? ''}`;
    const activeQueryKeyRef = useRef<string | null>(null);

    useEffect(() => {
        if (!isReady) return;
        if (activeQueryKeyRef.current === activeQueryKey) return;
        activeQueryKeyRef.current = activeQueryKey;

        const currentMonth = getCurrentMonthStart();
        const currentBounds = getMonthBounds(currentMonth);
        setSelectedMonth(currentMonth);

        // Al cambiar de cuenta el contexto de filtros anteriores deja de aplicar.
        appliedFiltersRef.current = { types: [], deleted: false };
        setAppliedFilterActive(false);
        setFilterTypes([]);
        setFilterDeleted(false);
        setSelectedTags([]);
        // El debounce de tags pasará a undefined; se ignora su fetch.
        if (debouncedTags !== undefined) {
            skipTagsEffectRef.current = true;
        }

        contentFadeAnim.setValue(0);
        resetTransactions();

        if (!selectedAccountId) {
            Animated.timing(contentFadeAnim, {
                toValue: 1,
                duration: 300,
                useNativeDriver: true,
            }).start();
            return;
        }

        const queryKeyAtStart = activeQueryKey;

        (async () => {
            await doFetch({ refresh: true, tags: undefined }, currentBounds);

            // Si la cuenta cambió mientras la petición estaba en vuelo, no
            // pisamos el estado de la nueva consulta.
            if (activeQueryKeyRef.current !== queryKeyAtStart) return;

            setFirstMount(false);
            Animated.timing(contentFadeAnim, {
                toValue: 1,
                duration: 400,
                useNativeDriver: true,
            }).start();
        })();
    }, [
        isReady,
        activeQueryKey,
        selectedAccountId,
        doFetch,
        contentFadeAnim,
        resetTransactions,
        debouncedTags,
    ]);

    const applyFilters = useCallback(async () => {
        closeFilterModal();

        appliedFiltersRef.current = {
            types: filterTypes,
            deleted: filterDeleted,
        };
        setAppliedFilterActive(filterTypes.length > 0 || filterDeleted);

        await doFetch({
            refresh: true,
            types: filterTypes.length > 0 ? filterTypes.join(',') : undefined,
            deleted: filterDeleted,
            tags: debouncedTags,
        }, monthBounds);
    }, [closeFilterModal, filterTypes, filterDeleted, debouncedTags, doFetch, monthBounds]);

    const toggleFilterType = useCallback((type: string) => {
        setFilterTypes(prev => (
            prev.includes(type)
                ? prev.filter(t => t !== type)
                : [...prev, type]
        ));
    }, []);

    const clearFilters = useCallback(() => {
        setFilterTypes([]);
        setFilterDeleted(false);
        setSelectedTags([]);
    }, []);

    const onToggleTag = useCallback((tagName: string) => {
        setSelectedTags(prev => {
            if (prev.includes(tagName)) {
                return prev.filter(t => t !== tagName);
            }
            if (prev.length > 19) return prev;
            return [...prev, tagName];
        });
    }, []);

    const hasActiveFilters = appliedFilterActive || selectedTags.length > 0;
    const showSkeleton = !isReady || (firstMount && !!selectedAccountId);

    return {
        isReady,
        loadingWallet,
        isFiltering: isRefreshingData && !firstMount,
        transactions,
        paginationTransactions,
        selectedAccount,
        isBalanceHidden,
        modalVisible,
        filterModalVisible,
        filterTypes,
        selectedTags,
        contentFadeAnim,
        showSkeleton,

        // Mes
        selectedMonth,
        maxMonth,
        monthLabel,
        isCurrentMonth,
        changeMonth,
        goToCurrentMonth,

        toggleBalanceHidden,
        setModalVisible,
        openFilterModal,
        closeFilterModal,
        handleOpenModal,
        handleCloseModal,
        handleRefresh,
        handleEndReached,
        applyFilters,
        toggleFilterType,
        clearFilters,
        onToggleTag,
        setFilterDeleted,
        filterDeleted,

        hasActiveFilters,
        buttonText: selectedAccount ? `${selectedAccount.name} ${selectedAccount.currency}` : t('transactions.selectAccountShort')
    };
}
