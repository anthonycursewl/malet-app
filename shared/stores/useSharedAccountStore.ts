import { create } from "zustand";
import { MALET_API_URL } from "../config/malet.config";
import { SharedAccount } from "../entities/SharedAccount";
import { secureFetch } from "../http/secureFetch";
import { offlineQueue } from "../offline/offlineQueue";
import { dataCache, CACHE_KEYS } from "../offline/dataCache";
import { isOnline } from "../offline/networkUtils";
import { useSessionStore } from "./useSessionStore";
import { sessionEpoch } from "../session/epoch";

/** Descarta páginas de cuentas compartidas que llegan fuera de sesión. */
let sharedAccountsRequestSeq = 0;
let removedSharedAccountsRequestSeq = 0;

const normalizeSearch = (search?: string | null) => (search ?? "").trim();

const sharedAccountsCacheKey = (userId: string, search?: string) => {
    const term = normalizeSearch(search);
    return term
        ? `${CACHE_KEYS.SHARED_ACCOUNTS}_${userId}_search_${encodeURIComponent(term)}`
        : `${CACHE_KEYS.SHARED_ACCOUNTS}_${userId}`;
};

const removedSharedAccountsCacheKey = (userId: string) =>
    `${CACHE_KEYS.SHARED_ACCOUNTS}_${userId}_removed`;

/** Misma búsqueda que aplica el backend, para poder filtrar la caché offline. */
const matchesSearch = (account: SharedAccount, search?: string) => {
    const term = normalizeSearch(search).toLowerCase();
    if (!term) return true;

    return [
        account.name,
        account.account_id,
        account.phone_associated,
        account.email_associated,
        account.identification_number,
    ].some((value) => (value ?? "").toString().toLowerCase().includes(term));
};

interface SharedAccountStore {
    loading: boolean;
    setLoading: (v: boolean) => void;
    error: string | null;
    setError: (err: string | null) => void;

    sharedAccounts: SharedAccount[];
    setSharedAccounts: (accounts: SharedAccount[]) => void;

    /** Término aplicado al listado activo (la UI hace el debounce). */
    search: string;
    pagination: { cursor: string | null; take: number; isEnd: boolean };

    removedAccounts: SharedAccount[];
    removedLoading: boolean;
    removedError: string | null;
    removedPagination: { cursor: string | null; take: number; isEnd: boolean };

    // Actions
    getSharedAccounts: (
        account_id?: string,
        options?: { refresh?: boolean; search?: string }
    ) => Promise<void>;
    fetchSharedAccounts: (options?: {
        account_id?: string;
        search?: string;
        refresh?: boolean;
    }) => Promise<void>;
    fetchRemovedSharedAccounts: (options?: { refresh?: boolean }) => Promise<void>;
    createSharedAccount: (data: {
        name: string;
        account_id: string;
        identification_number: string;
        phone_associated?: string;
        email_associated?: string;
    }) => Promise<SharedAccount | null>;
    updateSharedAccount: (
        id: string,
        data: Partial<{
            name: string;
            account_id: string;
            identification_number: string;
            phone_associated: string;
            email_associated: string;
        }>
    ) => Promise<SharedAccount | null>;
    deleteSharedAccount: (id: string) => Promise<boolean>;
    restoreSharedAccount: (id: string) => Promise<boolean>;
    hardDeleteSharedAccount: (id: string) => Promise<boolean>;
    logoutSharedAccount: () => void;
}

/**
 * Persiste las listas visibles y mantiene la caché base coherente cuando hay
 * una búsqueda activa (la caché de búsqueda no debe contaminar la base).
 */
async function persistSharedAccountCaches(
    getState: () => SharedAccountStore,
    userId: string,
    options: { removedId?: string; restored?: SharedAccount } = {}
): Promise<void> {
    const state = getState();

    await dataCache.set(
        sharedAccountsCacheKey(userId, state.search),
        state.sharedAccounts
    );
    await dataCache.set(
        removedSharedAccountsCacheKey(userId),
        state.removedAccounts
    );

    const baseKey = sharedAccountsCacheKey(userId);
    const base = await dataCache.get<SharedAccount[]>(baseKey);
    if (!base) return;

    let next = base;
    if (options.removedId) {
        next = next.filter((account) => account.id !== options.removedId);
    }
    if (options.restored && !next.some((account) => account.id === options.restored!.id)) {
        next = [options.restored, ...next];
    }

    if (next !== base) {
        await dataCache.set(baseKey, next);
    }
}

export const useSharedAccountStore = create<SharedAccountStore>((set, get) => ({
    loading: false,
    error: null,
    setLoading: (v: boolean) => set({ loading: v }),
    setError: (err: string | null) => set({ error: err }),

    sharedAccounts: [],
    setSharedAccounts: (accounts: SharedAccount[]) => set({ sharedAccounts: accounts }),

    search: "",
    pagination: { cursor: null, take: 10, isEnd: false },

    removedAccounts: [],
    removedLoading: false,
    removedError: null,
    removedPagination: { cursor: null, take: 20, isEnd: false },

    getSharedAccounts: async (account_id, options = {}) => {
        await get().fetchSharedAccounts({
            account_id,
            search: options.search ?? "",
            refresh: options.refresh,
        });
    },

    fetchSharedAccounts: async (options = {}) => {
        const userId = useSessionStore.getState().currentUserId;
        if (!userId) return;

        const { account_id, refresh = false } = options;
        const term = normalizeSearch(options.search);
        const state = get();
        // Si cambia el término, el cursor anterior ya no sirve: recarga.
        const shouldRefresh = refresh || state.search !== term;

        if (state.loading && !shouldRefresh) return;
        if (state.pagination.isEnd && !shouldRefresh) return;

        const requestId = ++sharedAccountsRequestSeq;
        const requestEpoch = sessionEpoch.current();
        set({ loading: true, error: null, search: term });

        try {
            if (await isOnline()) {
                const take = state.pagination.take;
                const cursor = shouldRefresh ? null : state.pagination.cursor;

                let url = `${MALET_API_URL}/shared/accounts?take=${take}`;
                if (account_id) url += `&account_id=${encodeURIComponent(account_id)}`;
                if (term) url += `&search=${encodeURIComponent(term)}`;
                if (cursor) url += `&cursor=${encodeURIComponent(cursor)}`;

                const { error, response } = await secureFetch<{ data: SharedAccount[]; nextCursor: string | null }>({
                    url,
                    method: 'GET',
                });

                if (requestId !== sharedAccountsRequestSeq) return;
                if (
                    requestEpoch !== sessionEpoch.current() ||
                    useSessionStore.getState().currentUserId !== userId
                ) {
                    return;
                }
                if (error || !response) throw new Error(error ?? 'Error fetching shared accounts');

                const rows = Array.isArray(response.data) ? response.data : [];
                const isEnd = response.nextCursor === null || rows.length === 0;
                set((s) => {
                    const base = shouldRefresh ? [] : s.sharedAccounts;
                    const seen = new Set(base.map((sa) => sa.id));
                    const newAccounts = shouldRefresh
                        ? rows
                        : [...base, ...rows.filter((sa) => !seen.has(sa.id))];

                    return {
                        sharedAccounts: newAccounts,
                        pagination: { cursor: response.nextCursor, take, isEnd },
                        loading: false,
                        error: null,
                        search: term,
                    };
                });
                await dataCache.set(
                    sharedAccountsCacheKey(userId, term),
                    get().sharedAccounts
                );
            } else {
                let cached = await dataCache.get<SharedAccount[]>(
                    sharedAccountsCacheKey(userId, term)
                );
                if (!cached && term) {
                    const base = await dataCache.get<SharedAccount[]>(
                        sharedAccountsCacheKey(userId)
                    );
                    cached = base
                        ? base.filter((account) => matchesSearch(account, term))
                        : null;
                }

                if (requestId !== sharedAccountsRequestSeq) return;
                if (
                    requestEpoch !== sessionEpoch.current() ||
                    useSessionStore.getState().currentUserId !== userId
                ) {
                    return;
                }
                set({
                    sharedAccounts: cached ?? [],
                    loading: false,
                    error: null,
                    search: term,
                    pagination: { cursor: null, take: state.pagination.take, isEnd: true },
                });
            }
        } catch (e: any) {
            if (requestId !== sharedAccountsRequestSeq) return;
            if (
                requestEpoch !== sessionEpoch.current() ||
                useSessionStore.getState().currentUserId !== userId
            ) {
                return;
            }
            set({ error: e?.message ?? 'Error fetching shared accounts', loading: false });
        }
    },

    fetchRemovedSharedAccounts: async (options = {}) => {
        const userId = useSessionStore.getState().currentUserId;
        if (!userId) return;

        const { refresh = false } = options;
        const state = get();

        if (state.removedLoading && !refresh) return;
        if (state.removedPagination.isEnd && !refresh) return;

        const requestId = ++removedSharedAccountsRequestSeq;
        const requestEpoch = sessionEpoch.current();
        set({ removedLoading: true, removedError: null });

        try {
            if (await isOnline()) {
                const take = state.removedPagination.take;
                const cursor = refresh ? null : state.removedPagination.cursor;

                let url = `${MALET_API_URL}/shared/accounts?status=deleted&take=${take}`;
                if (cursor) url += `&cursor=${encodeURIComponent(cursor)}`;

                const { error, response } = await secureFetch<{ data: SharedAccount[]; nextCursor: string | null }>({
                    url,
                    method: 'GET',
                });

                if (requestId !== removedSharedAccountsRequestSeq) return;
                if (
                    requestEpoch !== sessionEpoch.current() ||
                    useSessionStore.getState().currentUserId !== userId
                ) {
                    return;
                }
                if (error || !response) throw new Error(error ?? 'Error fetching removed shared accounts');

                const rows = Array.isArray(response.data) ? response.data : [];
                const isEnd = response.nextCursor === null || rows.length === 0;

                set((s) => {
                    const base = refresh ? [] : s.removedAccounts;
                    const seen = new Set(base.map((sa) => sa.id));
                    return {
                        removedAccounts: refresh
                            ? rows
                            : [...base, ...rows.filter((sa) => !seen.has(sa.id))],
                        removedPagination: { cursor: response.nextCursor, take, isEnd },
                        removedLoading: false,
                        removedError: null,
                    };
                });
                await dataCache.set(
                    removedSharedAccountsCacheKey(userId),
                    get().removedAccounts
                );
            } else {
                const cached = await dataCache.get<SharedAccount[]>(
                    removedSharedAccountsCacheKey(userId)
                );

                if (requestId !== removedSharedAccountsRequestSeq) return;
                if (
                    requestEpoch !== sessionEpoch.current() ||
                    useSessionStore.getState().currentUserId !== userId
                ) {
                    return;
                }
                set({
                    removedAccounts: cached ?? [],
                    removedLoading: false,
                    removedError: null,
                    removedPagination: {
                        cursor: null,
                        take: state.removedPagination.take,
                        isEnd: true,
                    },
                });
            }
        } catch (e: any) {
            if (requestId !== removedSharedAccountsRequestSeq) return;
            if (
                requestEpoch !== sessionEpoch.current() ||
                useSessionStore.getState().currentUserId !== userId
            ) {
                return;
            }
            set({
                removedError: e?.message ?? 'Error fetching removed shared accounts',
                removedLoading: false,
            });
        }
    },

    createSharedAccount: async (data) => {
        const userId = useSessionStore.getState().currentUserId;
        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const { error, response } = await secureFetch<SharedAccount>({
                    url: `${MALET_API_URL}/shared/accounts`,
                    method: 'POST',
                    body: data,
                });
                if (error || !response) throw new Error(error ?? 'Error creating shared account');

                set({
                    sharedAccounts: [response, ...get().sharedAccounts],
                    error: null,
                    loading: false,
                });
                if (userId) {
                    await persistSharedAccountCaches(get, userId, { restored: response });
                }
                return response;
            } else {
                const offlineId = 'offline_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
                const offlineSa: SharedAccount = {
                    id: offlineId,
                    name: data.name,
                    account_id: data.account_id,
                    identification_number: data.identification_number,
                    phone_associated: data.phone_associated,
                    email_associated: data.email_associated,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                };
                await offlineQueue.enqueue({
                    entityType: 'shared_accounts',
                    action: 'create',
                    payload: data,
                });
                set({
                    sharedAccounts: [offlineSa, ...get().sharedAccounts],
                    error: null,
                    loading: false,
                });
                if (userId) {
                    await persistSharedAccountCaches(get, userId, { restored: offlineSa });
                }
                return offlineSa;
            }
        } catch (e: any) {
            set({ error: e?.message ?? 'Error creating shared account', loading: false });
            return null;
        }
    },

    updateSharedAccount: async (id, data) => {
        const userId = useSessionStore.getState().currentUserId;
        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const { error, response } = await secureFetch<SharedAccount>({
                    url: `${MALET_API_URL}/shared/accounts/${id}`,
                    method: 'PUT',
                    body: data,
                });
                if (error || !response) throw new Error(error ?? 'Error updating shared account');
            } else {
                await offlineQueue.enqueue({
                    entityType: 'shared_accounts',
                    action: 'update',
                    payload: { id, ...data },
                });
            }

            set({
                loading: false,
                error: null,
                sharedAccounts: get().sharedAccounts.map((sa) =>
                    sa.id === id ? { ...sa, ...data } : sa
                ),
            });
            if (userId) {
                await persistSharedAccountCaches(get, userId);
            }
            return get().sharedAccounts.find((sa) => sa.id === id) ?? null;
        } catch (e: any) {
            set({ error: e?.message ?? 'Error updating shared account', loading: false });
            return null;
        }
    },

    deleteSharedAccount: async (id) => {
        const userId = useSessionStore.getState().currentUserId;
        const account = get().sharedAccounts.find((sa) => sa.id === id);
        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const { error } = await secureFetch({
                    url: `${MALET_API_URL}/shared/accounts/${id}`,
                    method: 'DELETE',
                });
                if (error) throw new Error(error);
            } else {
                await offlineQueue.enqueue({
                    entityType: 'shared_accounts',
                    action: 'delete',
                    payload: { id },
                });
            }

            const removed = account
                ? { ...account, deleted_at: new Date().toISOString() }
                : null;

            set((s) => ({
                sharedAccounts: s.sharedAccounts.filter((sa) => sa.id !== id),
                removedAccounts: removed
                    ? [removed, ...s.removedAccounts.filter((sa) => sa.id !== id)]
                    : s.removedAccounts,
                error: null,
                loading: false,
            }));

            if (userId) {
                await persistSharedAccountCaches(get, userId, { removedId: id });
                // Mantén ambas listas alineadas con el servidor (o con la caché
                // actualizada cuando no hay conexión).
                await Promise.all([
                    get().fetchSharedAccounts({ search: get().search, refresh: true }),
                    get().fetchRemovedSharedAccounts({ refresh: true }),
                ]);
            }
            return true;
        } catch (e: any) {
            set({ error: e?.message ?? 'Error deleting shared account', loading: false });
            return false;
        }
    },

    restoreSharedAccount: async (id) => {
        const userId = useSessionStore.getState().currentUserId;
        const account = get().removedAccounts.find((sa) => sa.id === id);
        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const { error } = await secureFetch({
                    url: `${MALET_API_URL}/shared/accounts/${id}/restore`,
                    method: 'PUT',
                });
                if (error) throw new Error(error);
            } else {
                await offlineQueue.enqueue({
                    entityType: 'shared_accounts',
                    action: 'restore',
                    payload: { id },
                });
            }

            const restored = account
                ? { ...account, deleted_at: null }
                : null;

            set((s) => ({
                removedAccounts: s.removedAccounts.filter((sa) => sa.id !== id),
                sharedAccounts:
                    restored && matchesSearch(restored, s.search)
                        ? [restored, ...s.sharedAccounts.filter((sa) => sa.id !== id)]
                        : s.sharedAccounts,
                loading: false,
                error: null,
            }));

            if (userId) {
                await persistSharedAccountCaches(get, userId, { restored: restored ?? undefined });
                await Promise.all([
                    get().fetchSharedAccounts({ search: get().search, refresh: true }),
                    get().fetchRemovedSharedAccounts({ refresh: true }),
                ]);
            }
            return true;
        } catch (e: any) {
            set({ error: e?.message ?? 'Error restoring shared account', loading: false });
            return false;
        }
    },

    hardDeleteSharedAccount: async (id) => {
        const userId = useSessionStore.getState().currentUserId;
        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const { error } = await secureFetch({
                    url: `${MALET_API_URL}/shared/accounts/${id}/hard`,
                    method: 'DELETE',
                });
                if (error) throw new Error(error);
            } else {
                await offlineQueue.enqueue({
                    entityType: 'shared_accounts',
                    action: 'delete',
                    payload: { id, hard: true },
                });
            }

            set((s) => ({
                sharedAccounts: s.sharedAccounts.filter((sa) => sa.id !== id),
                removedAccounts: s.removedAccounts.filter((sa) => sa.id !== id),
                error: null,
                loading: false,
            }));

            if (userId) {
                await persistSharedAccountCaches(get, userId, { removedId: id });
                await Promise.all([
                    get().fetchSharedAccounts({ search: get().search, refresh: true }),
                    get().fetchRemovedSharedAccounts({ refresh: true }),
                ]);
            }
            return true;
        } catch (e: any) {
            set({ error: e?.message ?? 'Error hard deleting shared account', loading: false });
            return false;
        }
    },

    logoutSharedAccount: () => {
        sharedAccountsRequestSeq += 1;
        removedSharedAccountsRequestSeq += 1;
        set({
            loading: false,
            error: null,
            search: "",
            sharedAccounts: [],
            pagination: { cursor: null, take: 10, isEnd: false },
            removedAccounts: [],
            removedLoading: false,
            removedError: null,
            removedPagination: { cursor: null, take: 20, isEnd: false },
        });
    },
}));
