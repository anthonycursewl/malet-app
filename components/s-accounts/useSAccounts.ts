import { useState, useCallback, useEffect } from 'react';
import { Alert, Share } from 'react-native';
import { router } from 'expo-router';
import { useSharedAccountStore } from '@/shared/stores/useSharedAccountStore';
import { useToastStore } from '@/shared/stores/useToastStore';
import { SharedAccount } from '@/shared/entities/SharedAccount';

/** Espera a que el usuario deje de escribir antes de consultar al backend. */
const SEARCH_DEBOUNCE_MS = 320;

export const useSAccounts = () => {
    const {
        fetchSharedAccounts,
        fetchRemovedSharedAccounts,
        sharedAccounts,
        removedAccounts,
        loading,
        removedLoading,
        error,
        removedError,
        removedPagination,
        search,
        deleteSharedAccount,
        restoreSharedAccount,
        hardDeleteSharedAccount,
    } = useSharedAccountStore();

    const [modalVisible, setModalVisible] = useState(false);
    const [selectedAccount, setSelectedAccount] = useState<SharedAccount | null>(null);
    const [shareAmount, setShareAmount] = useState('');
    const [searchText, setSearchText] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [busyRemovedId, setBusyRemovedId] = useState<string | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchText.trim());
        }, SEARCH_DEBOUNCE_MS);

        return () => clearTimeout(timer);
    }, [searchText]);

    // La búsqueda (incluida la inicial vacía) siempre recarga desde la primera página.
    useEffect(() => {
        void fetchSharedAccounts({ search: debouncedSearch, refresh: true });
    }, [debouncedSearch, fetchSharedAccounts]);

    useEffect(() => {
        void fetchRemovedSharedAccounts({ refresh: true });
    }, [fetchRemovedSharedAccounts]);

    const loadAccounts = useCallback(() => {
        void Promise.all([
            fetchSharedAccounts({ search: debouncedSearch, refresh: true }),
            fetchRemovedSharedAccounts({ refresh: true }),
        ]);
    }, [debouncedSearch, fetchSharedAccounts, fetchRemovedSharedAccounts]);

    const loadRemovedAccounts = useCallback(() => {
        void fetchRemovedSharedAccounts({ refresh: true });
    }, [fetchRemovedSharedAccounts]);

    const loadMoreRemovedAccounts = useCallback(() => {
        void fetchRemovedSharedAccounts();
    }, [fetchRemovedSharedAccounts]);

    const clearSearch = useCallback(() => {
        setSearchText('');
        setDebouncedSearch('');
    }, []);

    const openCreateModal = () => {
        router.push('/s-accounts/manage');
    };

    const openDetailsModal = (account: SharedAccount) => {
        setSelectedAccount(account);
        setModalVisible(true);
    };

    const closeDetailsModal = () => {
        setModalVisible(false);
        setShareAmount('');
    };

    const handleDelete = (id: string) => {
        const toastId = useToastStore.getState().add({
            type: 'info',
            message: '¿Eliminar cuenta compartida?',
            actionLabel: 'Eliminar',
            onAction: async () => {
                useToastStore.getState().update(toastId, { type: 'loading', message: 'Eliminando...', actionLabel: undefined });
                const success = await deleteSharedAccount(id);
                if (success) {
                    useToastStore.getState().update(toastId, { type: 'success', message: 'Cuenta eliminada', duration: 2000, actionLabel: undefined });
                } else {
                    useToastStore.getState().update(toastId, { type: 'error', message: 'Error al eliminar', duration: 3000, actionLabel: undefined });
                }
                setModalVisible(false);
            },
        });
    };

    const handleRestore = useCallback(async (account: SharedAccount) => {
        if (busyRemovedId) return;

        setBusyRemovedId(account.id);
        const success = await restoreSharedAccount(account.id);
        setBusyRemovedId(null);

        useToastStore.getState().add({
            type: success ? 'success' : 'error',
            message: success
                ? `“${account.name}” se restauró.`
                : 'No pudimos restaurar la cuenta.',
            duration: success ? 2200 : 3200,
        });
    }, [busyRemovedId, restoreSharedAccount]);

    const runHardDelete = useCallback(async (account: SharedAccount) => {
        if (busyRemovedId) return;

        setBusyRemovedId(account.id);
        const success = await hardDeleteSharedAccount(account.id);
        setBusyRemovedId(null);

        useToastStore.getState().add({
            type: success ? 'success' : 'error',
            message: success
                ? `“${account.name}” se eliminó definitivamente.`
                : 'No pudimos eliminar definitivamente la cuenta.',
            duration: success ? 2200 : 3200,
        });
    }, [busyRemovedId, hardDeleteSharedAccount]);

    /** Dos confirmaciones explícitas antes de borrar de forma irreversible. */
    const handleHardDelete = useCallback((account: SharedAccount) => {
        Alert.alert(
            'Eliminar definitivamente',
            `“${account.name}” se borrará para siempre.`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Continuar',
                    style: 'destructive',
                    onPress: () => {
                        Alert.alert(
                            'Última confirmación',
                            'Esta acción no se puede deshacer.',
                            [
                                { text: 'Cancelar', style: 'cancel' },
                                {
                                    text: 'Eliminar definitivamente',
                                    style: 'destructive',
                                    onPress: () => void runHardDelete(account),
                                },
                            ]
                        );
                    },
                },
            ]
        );
    }, [runHardDelete]);

    const handleShare = async () => {
        if (!selectedAccount) return;

        let message = `*Detalles de Pago - Malet*\n\n`;
        message += `Para: ${selectedAccount.name}\n`;
        if (selectedAccount.account_id) message += `ID de Cuenta: ${selectedAccount.account_id}\n`;
        message += `Documento: ${selectedAccount.identification_number}\n`;

        if (shareAmount.trim()) {
            message += `\n*Monto a pagar: ${Number(shareAmount).toFixed(2)}*\n`;
        }

        try {
            await Share.share({
                message: message,
            });
        } catch (error) {
            console.error("Error sharing:", error);
        }
    };

    const handleEdit = () => {
        if (!selectedAccount) return;
        setModalVisible(false);
        router.push(`/s-accounts/manage?id=${selectedAccount.id}`);
    };

    return {
        sharedAccounts,
        removedAccounts,
        loading,
        removedLoading,
        error,
        removedError,
        removedHasMore: !removedPagination.isEnd,
        search: searchText,
        appliedSearch: search,
        searching: searchText.trim() !== debouncedSearch,
        busyRemovedId,
        modalVisible,
        selectedAccount,
        shareAmount,
        setShareAmount,
        setSearchText,
        clearSearch,
        loadAccounts,
        loadRemovedAccounts,
        loadMoreRemovedAccounts,
        openCreateModal,
        openDetailsModal,
        closeDetailsModal,
        handleDelete,
        handleRestore,
        handleHardDelete,
        handleShare,
        handleEdit
    };
};
