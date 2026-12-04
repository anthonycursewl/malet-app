import { create } from "zustand";
import { MALET_API_URL } from "../config/malet.config";
import { TransactionItem } from "../entities/TransactionItem";
import { secureFetch } from "../http/secureFetch";
import { offlineQueue } from "../offline/offlineQueue";
import { dataCache, CACHE_KEYS } from "../offline/dataCache";
import { isOnline } from "../offline/networkUtils";
import { useSessionStore } from "./useSessionStore";
import { useToastStore } from "./useToastStore";

interface Tasas {
    fuente: string;
    nombre: string;
    compra: number | null;
    venta: number | null;
    promedio: number;
    fechaActualizacion: string;
}

interface WalletStore {
    loading: boolean;
    setLoading: (loading: boolean) => void;
    error: string | null;
    setError: (error: string | null) => void;
    transactions: TransactionItem[];
    setTransactions: (
        transactions: TransactionItem[] | ((prev: TransactionItem[]) => TransactionItem[])
    ) => void;
    previewTransactions: TransactionItem[];
    setPreviewTransactions: (transactions: TransactionItem[]) => void;
    paginationTransactions: {
        cursor: string | null;
        take: number;
        isEnd: boolean;
    };
    setPaginationTransactions: (pagination: {
        cursor: string | null;
        take: number;
        isEnd: boolean;
    }) => void;

    addTransaction: (
        transaction: Omit<TransactionItem, 'id' | 'issued_at'>
    ) => Promise<TransactionItem | undefined>;
    getHistoryTransactions: (
        account_id: string,
        user_id?: string,
        options?: {
            refresh?: boolean;
            types?: string;
            deleted?: boolean;
            startDate?: string;
            endDate?: string;
            tags?: string;
        }
    ) => Promise<void>;
    getPreviewTransactions: (account_id: string, user_id?: string) => Promise<void>;
    completePendingTransaction: (id: string, type: 'saving' | 'expense') => Promise<boolean>;
    deleteTransaction: (id: string) => Promise<boolean>;
    restoreTransaction: (id: string) => Promise<boolean>;
    logoutWallet: () => void;
    clearStore: () => void;

    tasas: Tasas[];
    setTasas: (tasas: Tasas[]) => void;
    getTasas: () => Promise<void>;
}

/**
 * Hash determinista de 64 bits (dos variantes FNV-1a de 32 bits) para
 * construir claves de caché cortas sin usar APIs nativas de crypto.
 * Mismo input => mismo output en Hermes, Node y JSC.
 */
function hashCacheKey(value: string): string {
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;

    for (let i = 0; i < value.length; i += 1) {
        const code = value.charCodeAt(i);
        h1 = Math.imul(h1 ^ code, 0x01000193);
        h2 = Math.imul(h2 ^ code, 0x85ebca6b);
        h2 ^= h2 >>> 13;
    }

    return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * La clave incluye el queryKey completo (usuario, cuenta, tipo, eliminados,
 * rango mensual y tags), por lo que cada combinación tiene su propia caché.
 * Se usa prefijo v2 para ignorar las claves legacy sin rango/filtros.
 */
const CACHE_KEY_TRANSACTIONS = (queryKey: string) =>
    `@cache_transactions_v2_${hashCacheKey(queryKey)}`;
const CACHE_KEY_PREVIEW = (userId: string, accountId: string) =>
    `${CACHE_KEYS.TRANSACTIONS_PREVIEW(accountId)}_${userId}`;

/** Descarta páginas/respuestas viejas al cambiar filtros, cuenta o usuario. */
let historyRequestSeq = 0;
let historyQueryKey: string | null = null;
let previewRequestSeq = 0;

const buildHistoryQueryKey = (
    userId: string,
    accountId: string,
    options: {
        types?: string;
        deleted?: boolean;
        startDate?: string;
        endDate?: string;
        tags?: string;
    }
): string =>
    [
        userId,
        accountId,
        options.types ?? '',
        options.deleted === undefined ? '' : String(options.deleted),
        options.startDate ?? '',
        options.endDate ?? '',
        options.tags ?? '',
    ].join('|');

export const useWalletStore = create<WalletStore>((set, get) => ({
    loading: false,
    setLoading: (loading: boolean) => set({ loading }),
    error: null,
    setError: (error: string | null) => set({ error }),

    transactions: [],
    setTransactions: (transactionsOrUpdater) => {
        if (typeof transactionsOrUpdater === 'function') {
            set((state) => ({
                transactions: (transactionsOrUpdater as any)(state.transactions),
            }));
        } else {
            set({ transactions: transactionsOrUpdater });
        }
    },

    previewTransactions: [],
    setPreviewTransactions: (transactions: TransactionItem[]) =>
        set({ previewTransactions: transactions }),

    paginationTransactions: {
        cursor: null,
        take: 10,
        isEnd: false,
    },
    setPaginationTransactions: (pagination) => set({ paginationTransactions: pagination }),

    tasas: [] as Tasas[],
    setTasas: (tasas: Tasas[]) => set({ tasas: tasas }),

    getTasas: async (): Promise<void> => {
        try {
            const response = await fetch('https://ve.dolarapi.com/v1/dolares');
            if (!response.ok) {
                set({ error: 'Failed to fetch rates' });
                return;
            }
            const data: Tasas[] = await response.json();
            set({ error: null, tasas: data });
        } catch (e: any) {
            set({ error: e?.message ?? 'Failed to fetch rates' });
        }
    },

    addTransaction: async (transaction) => {
        const userId = useSessionStore.getState().currentUserId;
        if (!userId) {
            get().setError('No active session');
            return undefined;
        }

        get().setLoading(true);
        try {
            if (await isOnline()) {
                const { error, response } = await secureFetch<TransactionItem>({
                    url: `${MALET_API_URL}/transactions/save`,
                    method: 'POST',
                    body: transaction,
                });
                if (error || !response) throw new Error(error ?? 'Error creating transaction');

                if (transaction.tag_ids && transaction.tag_ids.length > 0) {
                    await secureFetch({
                        url: `${MALET_API_URL}/tags/transactions/${response.id}`,
                        method: 'POST',
                        body: { tagIds: transaction.tag_ids },
                    });
                }

                get().setError(null);
                get().setLoading(false);
                useToastStore
                    .getState()
                    .add({ type: 'success', message: 'Transacción creada con éxito', duration: 3000 });
                get().setTransactions((prev) => [response, ...prev]);
                get().setPreviewTransactions([response, ...get().previewTransactions]);
                return response;
            } else {
                const offlineId = 'offline_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
                const offlineTx: TransactionItem = {
                    id: offlineId,
                    index_id: Date.now(),
                    name: transaction.name,
                    amount: String(transaction.amount),
                    type: transaction.type as any,
                    account_id: transaction.account_id,
                    currency_code: transaction.currency_code,
                    tag_ids: transaction.tag_ids,
                    issued_at: new Date(),
                };
                await offlineQueue.enqueue({
                    entityType: 'transactions',
                    action: 'create',
                    payload: { ...transaction, user_id: userId },
                });
                get().setError(null);
                get().setLoading(false);
                useToastStore
                    .getState()
                    .add({ type: 'info', message: 'Transacción guardada sin conexión', duration: 3000 });
                get().setTransactions((prev) => [offlineTx, ...prev]);
                get().setPreviewTransactions([offlineTx, ...get().previewTransactions]);
                return offlineTx;
            }
        } catch (e: any) {
            get().setError(e?.message ?? 'Error creando transacción');
            get().setLoading(false);
            return undefined;
        }
    },

    getHistoryTransactions: async (account_id, _user_id = '', options = {}) => {
        const userId = useSessionStore.getState().currentUserId;
        if (!userId || !account_id) return;

        const {
            refresh = false,
            types,
            startDate,
            endDate,
            tags,
            deleted,
        } = options;
        const state = get();
        const queryKey = buildHistoryQueryKey(userId, account_id, {
            types,
            startDate,
            endDate,
            tags,
            deleted,
        });
        const cacheKey = CACHE_KEY_TRANSACTIONS(queryKey);
        // Un cambio de filtros/cuenta fuerza primera página aunque el caller
        // no haya pedido refresh explícito.
        const isRefresh = refresh || queryKey !== historyQueryKey;

        if (!isRefresh && state.loading) return;
        if (!isRefresh && state.paginationTransactions.isEnd) return;

        historyQueryKey = queryKey;
        const requestId = ++historyRequestSeq;
        const take = state.paginationTransactions.take;
        const cursor = isRefresh ? null : state.paginationTransactions.cursor;

        set({ loading: true, error: null });

        try {
            if (await isOnline()) {
                const params = new URLSearchParams({
                    take: String(take),
                    account_id,
                    user_id: userId,
                });
                if (cursor) params.set('cursor', cursor);
                if (types) params.set('types', types);
                if (tags) params.set('tags', tags);
                if (startDate) params.set('startDate', startDate);
                if (endDate) params.set('endDate', endDate);
                if (typeof deleted === 'boolean') {
                    params.set('deleted', String(deleted));
                }

                const { error, response } = await secureFetch<{ data: TransactionItem[]; nextCursor: string | null }>({
                    url: `${MALET_API_URL}/transactions/history?${params.toString()}`,
                    method: 'GET',
                });

                if (requestId !== historyRequestSeq) return;
                if (useSessionStore.getState().currentUserId !== userId) return;
                if (error || !response) throw new Error(error ?? 'Failed to fetch transactions');

                const data = response.data ?? [];
                const isEnd = response.nextCursor === null || data.length === 0;

                set((s) => {
                    const base = isRefresh ? [] : s.transactions;
                    const seen = new Set(base.map((t) => t.id));
                    const merged = isRefresh
                        ? data
                        : [...base, ...data.filter((t) => !seen.has(t.id))];

                    return {
                        transactions: merged,
                        paginationTransactions: { cursor: response.nextCursor, take, isEnd },
                        loading: false,
                        error: null,
                    };
                });
                await dataCache.set(cacheKey, get().transactions);
            } else {
                const cached = await dataCache.get<TransactionItem[]>(cacheKey);
                if (requestId !== historyRequestSeq) return;
                if (useSessionStore.getState().currentUserId !== userId) return;

                if (isRefresh) {
                    set({
                        transactions: cached ?? [],
                        paginationTransactions: { cursor: null, take, isEnd: false },
                        loading: false,
                        error: null,
                    });
                } else {
                    set({ loading: false, error: null });
                }
            }
        } catch (e: any) {
            if (requestId !== historyRequestSeq) return;
            if (useSessionStore.getState().currentUserId !== userId) return;
            set({ error: e?.message ?? 'Failed to fetch transactions', loading: false });
        }
    },

    getPreviewTransactions: async (account_id: string) => {
        const userId = useSessionStore.getState().currentUserId;
        if (!userId || !account_id) return;

        const requestId = ++previewRequestSeq;

        try {
            if (await isOnline()) {
                const { error, response } = await secureFetch<{ data: TransactionItem[]; nextCursor: string | null }>({
                    url: `${MALET_API_URL}/transactions/history?take=3&account_id=${account_id}&user_id=${userId}`,
                    method: 'GET',
                });
                if (requestId !== previewRequestSeq) return;
                if (useSessionStore.getState().currentUserId !== userId) return;
                if (error || !response) throw new Error(error ?? 'Failed to fetch preview');
                set({ previewTransactions: response.data ?? [] });
                await dataCache.set(
                    CACHE_KEY_PREVIEW(userId, account_id),
                    response.data ?? []
                );
            } else {
                const cached = await dataCache.get<TransactionItem[]>(
                    CACHE_KEY_PREVIEW(userId, account_id)
                );
                if (requestId !== previewRequestSeq) return;
                if (useSessionStore.getState().currentUserId !== userId) return;
                if (cached) set({ previewTransactions: cached });
            }
        } catch (e: any) {
            if (requestId !== previewRequestSeq) return;
            if (useSessionStore.getState().currentUserId !== userId) return;
            set({ error: e?.message ?? 'Failed to fetch preview transactions' });
        }
    },

    completePendingTransaction: async (id: string, type: 'saving' | 'expense') => {
        try {
            if (await isOnline()) {
                const { error, response } = await secureFetch<TransactionItem>({
                    url: `${MALET_API_URL}/transactions/complete/${id}`,
                    method: 'PUT',
                    body: { type },
                });
                if (error || !response) throw new Error(error ?? 'Failed to complete transaction');
            } else {
                await offlineQueue.enqueue({
                    entityType: 'transactions',
                    action: 'update',
                    payload: { id, type, completed: true },
                });
            }

            set((s) => ({
                transactions: s.transactions.map((t) =>
                    t.id === id ? { ...t, type, pending_balance: undefined } : t
                ),
                previewTransactions: s.previewTransactions.map((t) =>
                    t.id === id ? { ...t, type, pending_balance: undefined } : t
                ),
            }));
            return true;
        } catch (e: any) {
            set({ error: e?.message ?? 'Failed to complete transaction' });
            return false;
        }
    },

    deleteTransaction: async (id: string) => {
        try {
            if (await isOnline()) {
                const { error } = await secureFetch({
                    url: `${MALET_API_URL}/transactions/${id}`,
                    method: 'DELETE',
                });
                if (error) throw new Error(error);
            } else {
                await offlineQueue.enqueue({
                    entityType: 'transactions',
                    action: 'delete',
                    payload: { id },
                });
            }

            set((s) => ({
                transactions: s.transactions.filter((t) => String(t.index_id) !== id),
                previewTransactions: s.previewTransactions.filter((t) => String(t.index_id) !== id),
            }));
            return true;
        } catch (e: any) {
            set({ error: e?.message ?? 'Failed to delete transaction' });
            return false;
        }
    },

    restoreTransaction: async (id: string) => {
        try {
            let restoredTx: TransactionItem | null = null;
            if (await isOnline()) {
                const { error, response } = await secureFetch<TransactionItem>({
                    url: `${MALET_API_URL}/transactions/${id}/restore`,
                    method: 'PUT',
                });
                if (error) throw new Error(error);
                restoredTx = response;
            } else {
                await offlineQueue.enqueue({
                    entityType: 'transactions',
                    action: 'update',
                    payload: { id, restored: true },
                });
            }

            if (restoredTx) {
                set((s) => ({
                    transactions: [restoredTx, ...s.transactions],
                    previewTransactions: [restoredTx, ...s.previewTransactions],
                }));
            }
            return true;
        } catch (e: any) {
            set({ error: e?.message ?? 'Failed to restore transaction' });
            return false;
        }
    },

    logoutWallet: () => {
        historyRequestSeq += 1;
        previewRequestSeq += 1;
        historyQueryKey = null;
        set({
            loading: false,
            error: null,
            transactions: [],
            previewTransactions: [],
            paginationTransactions: { cursor: null, take: 10, isEnd: false },
        });
    },

    clearStore: () => {
        historyRequestSeq += 1;
        previewRequestSeq += 1;
        historyQueryKey = null;
        set({
            loading: false,
            error: null,
            transactions: [],
            previewTransactions: [],
            paginationTransactions: { cursor: null, take: 10, isEnd: false },
        });
    },
}));
