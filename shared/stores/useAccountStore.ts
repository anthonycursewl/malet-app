import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { MALET_API_URL } from "../config/malet.config";
import { Account } from "../entities/Account";
import { secureFetch } from "../http/secureFetch";
import { offlineQueue } from "../offline/offlineQueue";
import { dataCache, CACHE_KEYS } from "../offline/dataCache";
import { isOnline } from "../offline/networkUtils";
import { useSessionStore } from "./useSessionStore";
import { sessionEpoch } from "../session/epoch";

/** Descarta respuestas de cuentas que llegan después de logout/cambio de usuario. */
let accountsRequestSeq = 0;
let deletedAccountsRequestSeq = 0;

const accountsCacheKey = (userId: string) =>
    `${CACHE_KEYS.ACCOUNTS}_${userId}`;
const deletedAccountsCacheKey = (userId: string) =>
    `${CACHE_KEYS.DELETED_ACCOUNTS}_${userId}`;

interface AccountStore {
    loading: boolean;
    setLoading: (v: boolean) => void;
    error: string | null;
    setError: (err: string | null) => void;
    accounts: Account[];
    deletedAccounts: Account[];
    selectedAccount: Account | null;
    setSelectedAccount: (account: Account | null) => Promise<void>;
    isBalanceHidden: boolean;
    toggleBalanceHidden: () => Promise<void>;
    loadBalanceHidden: () => Promise<void>;

    createAccount: (account: Omit<Account, 'created_at' | 'updated_at' | 'id'>) => Promise<Account>;
    updateAccount: (
        account_id: string,
        account: Partial<Omit<Account, 'id' | 'created_at' | 'updated_at' | 'user_id'>>
    ) => Promise<Account>;
    getAllAccountsByUserId: (options?: { refresh?: boolean }) => Promise<void>;
    getDeletedAccounts: (options?: { refresh?: boolean }) => Promise<void>;
    deleteAccount: (account_id: string) => Promise<boolean>;
    restoreAccount: (account_id: string) => Promise<boolean>;
    updateBalanceInMemory: (account_id: string, amount: number, type: 'expense' | 'saving') => Promise<void>;
    paginationDeletedAccounts: {
        cursor: string | null;
        take: number;
        isEnd: boolean;
    };
    setPaginationDeletedAccounts: (pagination: { cursor: string | null; take: number; isEnd: boolean }) => void;
    logoutAccount: () => Promise<void>;
}

export const useAccountStore = create<AccountStore>((set, get) => ({
    loading: false,
    error: null,
    setLoading: (v: boolean) => set({ loading: v }),
    setError: (err: string | null) => set({ error: err }),
    accounts: [],
    deletedAccounts: [],
    selectedAccount: null,
    isBalanceHidden: true,
    paginationDeletedAccounts: {
        cursor: null,
        take: 10,
        isEnd: false,
    },
    setPaginationDeletedAccounts: (pagination) => set({ paginationDeletedAccounts: pagination }),

    toggleBalanceHidden: async () => {
        const newValue = !get().isBalanceHidden;
        set({ isBalanceHidden: newValue });
        await AsyncStorage.setItem('isBalanceHidden', JSON.stringify(newValue));
    },

    loadBalanceHidden: async () => {
        const value = await AsyncStorage.getItem('isBalanceHidden');
        if (value) {
            set({ isBalanceHidden: JSON.parse(value) });
        }
    },

    setSelectedAccount: async (account: Account | null) => {
        set({ selectedAccount: account });
        if (account) {
            await AsyncStorage.setItem('selectedAccountId', account.id);
        } else {
            await AsyncStorage.removeItem('selectedAccountId');
        }
    },

    createAccount: async (account) => {
        const userId = useSessionStore.getState().currentUserId;
        if (!userId) throw new Error('No active session');

        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const { error, response } = await secureFetch<Account>({
                    url: MALET_API_URL + '/accounts/create',
                    method: 'POST',
                    body: account,
                });
                if (error || !response) throw new Error(error ?? 'Error al crear la cuenta');

                const asAccount = { ...response, user_id: userId, created_at: new Date(response.created_at), updated_at: new Date(response.updated_at) };
                set((s) => ({
                    accounts: [asAccount, ...s.accounts.filter((a) => a.id !== asAccount.id)],
                    loading: false,
                    error: null,
                }));
                await dataCache.set(accountsCacheKey(userId), get().accounts);
                return asAccount;
            } else {
                const offlineId = 'offline_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
                const offlineAccount: Account = {
                    id: offlineId,
                    user_id: userId,
                    name: account.name,
                    balance: account.balance,
                    currency: account.currency,
                    icon: account.icon,
                    created_at: new Date(),
                    updated_at: new Date(),
                };
                await offlineQueue.enqueue({
                    entityType: 'accounts',
                    action: 'create',
                    payload: { ...account, user_id: userId },
                });
                set((s) => ({
                    accounts: [offlineAccount, ...s.accounts],
                    loading: false,
                    error: null,
                }));
                return offlineAccount;
            }
        } catch (e: any) {
            set({ error: e?.message ?? 'Error al crear la cuenta', loading: false });
            throw e;
        }
    },

    updateAccount: async (account_id, account) => {
        const userId = useSessionStore.getState().currentUserId;
        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const { error } = await secureFetch({
                    url: MALET_API_URL + `/accounts/${account_id}`,
                    method: 'PUT',
                    body: account,
                });
                if (error) throw new Error(error);
            } else {
                await offlineQueue.enqueue({
                    entityType: 'accounts',
                    action: 'update',
                    payload: { id: account_id, ...account },
                });
            }

            const updatedAccounts = get().accounts.map((acc) =>
                acc.id === account_id ? { ...acc, ...account } : acc
            );
            set({ accounts: updatedAccounts, loading: false, error: null });

            if (get().selectedAccount?.id === account_id) {
                set({ selectedAccount: { ...get().selectedAccount!, ...account } });
            }
            if (userId) {
                await dataCache.set(accountsCacheKey(userId), get().accounts);
            }
            return get().accounts.find((a) => a.id === account_id)!;
        } catch (e: any) {
            set({ error: e?.message ?? 'Error al actualizar la cuenta', loading: false });
            throw e;
        }
    },

    getAllAccountsByUserId: async (options = {}) => {
        const userId = useSessionStore.getState().currentUserId;
        if (!userId) {
            set({ accounts: [], deletedAccounts: [] });
            return;
        }

        const { refresh = false } = options;
        if (get().loading && !refresh) return;

        const requestId = ++accountsRequestSeq;
        const requestEpoch = sessionEpoch.current();
        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const { error, response } = await secureFetch<Account[]>({
                    url: MALET_API_URL + '/accounts/get/all',
                    method: 'GET',
                });
                if (requestId !== accountsRequestSeq) return;
                if (
                    requestEpoch !== sessionEpoch.current() ||
                    useSessionStore.getState().currentUserId !== userId
                ) {
                    return;
                }
                if (error) throw new Error(error);

                const raw = response ?? [];
                const rawArr = Array.isArray(raw) ? raw : (raw as any)?.data ?? (raw as any)?.accounts ?? [];
                const accounts = rawArr.map((a: any) => ({
                    ...a,
                    user_id: userId,
                    created_at: new Date(a.created_at),
                    updated_at: new Date(a.updated_at),
                }));
                set({ accounts, loading: false, error: null });
                await dataCache.set(accountsCacheKey(userId), accounts);
            } else {
                const cached = await dataCache.get<Account[]>(accountsCacheKey(userId));
                if (requestId !== accountsRequestSeq) return;
                if (
                    requestEpoch !== sessionEpoch.current() ||
                    useSessionStore.getState().currentUserId !== userId
                ) {
                    return;
                }
                set({ accounts: cached ?? [], loading: false, error: null });
            }

            await get().loadBalanceHidden();

            const preferredAccountId = await AsyncStorage.getItem('selectedAccountId');
            if (requestId !== accountsRequestSeq) return;
            if (
                requestEpoch !== sessionEpoch.current() ||
                useSessionStore.getState().currentUserId !== userId
            ) {
                return;
            }
            const preferred = preferredAccountId
                ? get().accounts.find((acc) => acc.id === preferredAccountId)
                : undefined;
            set({
                selectedAccount: preferred ?? get().accounts[0] ?? null,
            });
        } catch (e: any) {
            if (requestId !== accountsRequestSeq) return;
            if (
                requestEpoch !== sessionEpoch.current() ||
                useSessionStore.getState().currentUserId !== userId
            ) {
                return;
            }
            set({ error: e?.message ?? 'Error al cargar las cuentas', loading: false });
        }
    },

    getDeletedAccounts: async (options = {}) => {
        const userId = useSessionStore.getState().currentUserId;
        if (!userId) return;

        const { refresh = false } = options;
        if (get().loading && !refresh) return;
        if (get().paginationDeletedAccounts.isEnd && !refresh) return;

        const requestId = ++deletedAccountsRequestSeq;
        const requestEpoch = sessionEpoch.current();
        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const take = get().paginationDeletedAccounts.take;
                const cursor = refresh ? null : get().paginationDeletedAccounts.cursor;

                let url = `${MALET_API_URL}/accounts/get/deleted?take=${take}&user_id=${userId}`;
                if (cursor) url += `&cursor=${cursor}`;

                const { error, response } = await secureFetch<{ data: Account[]; nextCursor: string | null }>({
                    url,
                    method: 'GET',
                });
                if (requestId !== deletedAccountsRequestSeq) return;
                if (
                    requestEpoch !== sessionEpoch.current() ||
                    useSessionStore.getState().currentUserId !== userId
                ) {
                    return;
                }
                if (error) throw new Error(error);

                const raw = response?.data ?? [];
                const accounts = raw.map((a: any) => ({
                    ...a,
                    user_id: userId,
                    created_at: new Date(a.created_at),
                    updated_at: new Date(a.updated_at),
                }));
                const nextCursor = response?.nextCursor ?? null;
                const isEnd = nextCursor === null || accounts.length === 0;

                if (refresh) {
                    set({
                        deletedAccounts: accounts,
                        paginationDeletedAccounts: { cursor: nextCursor, take, isEnd },
                        loading: false, error: null,
                    });
                } else {
                    set((s) => {
                        const seen = new Set(s.deletedAccounts.map((a) => a.id));
                        return {
                            deletedAccounts: [
                                ...s.deletedAccounts,
                                ...accounts.filter((a) => !seen.has(a.id)),
                            ],
                            paginationDeletedAccounts: { cursor: nextCursor, take, isEnd },
                            loading: false, error: null,
                        };
                    });
                }
                await dataCache.set(deletedAccountsCacheKey(userId), get().deletedAccounts);
            } else {
                const cached = await dataCache.get<Account[]>(deletedAccountsCacheKey(userId));
                if (requestId !== deletedAccountsRequestSeq) return;
                if (
                    requestEpoch !== sessionEpoch.current() ||
                    useSessionStore.getState().currentUserId !== userId
                ) {
                    return;
                }
                set({ deletedAccounts: cached ?? [], loading: false, error: null });
            }
        } catch (e: any) {
            if (requestId !== deletedAccountsRequestSeq) return;
            if (
                requestEpoch !== sessionEpoch.current() ||
                useSessionStore.getState().currentUserId !== userId
            ) {
                return;
            }
            set({ error: e?.message ?? 'Error al cargar la papelera', loading: false });
        }
    },

    deleteAccount: async (account_id) => {
        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const { error } = await secureFetch({
                    url: MALET_API_URL + `/accounts/${account_id}`,
                    method: 'DELETE',
                });
                if (error) throw new Error(error);
            } else {
                await offlineQueue.enqueue({
                    entityType: 'accounts',
                    action: 'delete',
                    payload: { id: account_id },
                });
            }

            const state = get();
            const isSelected = state.selectedAccount?.id === account_id;

            set({
                accounts: state.accounts.filter((acc) => acc.id !== account_id),
                error: null,
                loading: false,
                selectedAccount: isSelected ? null : state.selectedAccount,
            });

            if (isSelected) {
                await AsyncStorage.removeItem('selectedAccountId');
            }
            return true;
        } catch (e: any) {
            set({ error: e?.message ?? 'Error al eliminar la cuenta', loading: false });
            return false;
        }
    },

    restoreAccount: async (account_id) => {
        set({ loading: true, error: null });
        try {
            if (await isOnline()) {
                const { error } = await secureFetch({
                    url: MALET_API_URL + `/accounts/${account_id}/restore`,
                    method: 'PUT',
                });
                if (error) throw new Error(error);
            } else {
                await offlineQueue.enqueue({
                    entityType: 'accounts',
                    action: 'restore',
                    payload: { id: account_id },
                });
            }

            const state = get();
            const restoredAccount = state.deletedAccounts.find((a) => a.id === account_id);

            set({
                deletedAccounts: state.deletedAccounts.filter((acc) => acc.id !== account_id),
                accounts: restoredAccount ? [...state.accounts, restoredAccount] : state.accounts,
                error: null,
                loading: false,
            });
            return true;
        } catch (e: any) {
            set({ error: e?.message ?? 'Error al restaurar la cuenta', loading: false });
            return false;
        }
    },

    updateBalanceInMemory: async (account_id, amount, type) => {
        const state = get();
        const account = state.accounts.find((a) => a.id === account_id);
        const nextBalance =
            (account?.balance ?? 0) + (type === 'expense' ? -amount : amount);

        if (await isOnline()) {
            await secureFetch({
                url: MALET_API_URL + `/accounts/${account_id}/balance`,
                method: 'PATCH',
                body: { balance: nextBalance },
            });
        } else {
            await offlineQueue.enqueue({
                entityType: 'accounts',
                action: 'balance',
                payload: { id: account_id, balance: nextBalance },
            });
        }

        set((s) => ({
            accounts: s.accounts.map((a) =>
                a.id === account_id
                    ? { ...a, balance: nextBalance }
                    : a
            ),
            selectedAccount:
                s.selectedAccount?.id === account_id
                    ? {
                          ...s.selectedAccount,
                          balance: nextBalance,
                      }
                    : s.selectedAccount,
        }));
    },

    logoutAccount: async () => {
        accountsRequestSeq += 1;
        deletedAccountsRequestSeq += 1;
        await AsyncStorage.removeItem('selectedAccountId');
        set({
            loading: false,
            error: null,
            accounts: [],
            deletedAccounts: [],
            selectedAccount: null,
            paginationDeletedAccounts: { cursor: null, take: 10, isEnd: false },
        });
    },
}));
