import NetInfo from "@react-native-community/netinfo";
import { create } from "zustand";
import { MALET_API_URL } from "../config/malet.config";
import { UserPrimitives } from "../entities/User";
import { secureFetch, setAuthTokenCache } from "../http/secureFetch";
import { dataCache, CACHE_KEYS } from "../offline/dataCache";
import { BiometricService } from "../services/auth/biometric.service";
import { useAccountStore } from "./useAccountStore";
import { useSessionStore } from "./useSessionStore";
import { useSharedAccountStore } from "./useSharedAccountStore";
import { useShoppingListStore } from "./useShoppingListStore";
import { useTagStore } from "./useTagStore";
import { useToastStore } from "./useToastStore";
import { useWalletStore } from "./useWalletStore";
import { useGymStore } from "./useGymStore";
import { useAnalyticsStore } from "./useAnalyticsStore";
import { normalizeUserVerification } from "../utils/userVerification";
import { sessionEpoch } from "../session/epoch";
import {
    clearAuthToken,
    getStoredAuthToken,
    saveAuthToken,
} from "../services/auth/tokenStorage";

interface LoginResponse {
    access_token: string;
    user: UserPrimitives;
}

interface AuthStore {
    loading: boolean;
    setLoading: (loading: boolean) => void;
    error: string | null;
    setError: (error: string | null) => void;
    token: string | null;
    setToken: (token: string | null) => void;
    user: UserPrimitives;
    setUser: (user: UserPrimitives) => void;
    isBiometricAuthenticated: boolean;
    setBiometricAuthenticated: (value: boolean) => void;

    // Auth methods
    register: (user: Pick<UserPrimitives, 'name' | 'username' | 'email' | 'password'>) => Promise<boolean>;
    login: (credentials: { email: string; password: string }) => Promise<boolean>;
    loginWithGoogle: (token: string) => Promise<boolean>;
    loginWithBiometrics: () => Promise<boolean>;
    logout: () => Promise<boolean>;
    verifySession: () => Promise<boolean>;
}

export const useAuthStore = create<AuthStore>()((set, get) => ({
    loading: false,
    setLoading: (loading: boolean) => set({ loading }),
    error: null,
    setError: (error: string | null) => set({ error }),
    token: null,
    setToken: (token: string | null) => {
        setAuthTokenCache(token);
        set({ token });
    },
    user: {
        id: '',
        name: '',
        username: '',
        email: '',
        created_at: new Date(),
        password: '',
        verified: false,
        verification_type_id: null,
        verification_type: null,
        email_verified: false,
        email_verified_at: null,
    },
    setUser: (user: UserPrimitives) =>
        set((state) => {
            const normalized = normalizeUserVerification(user);
            if (state.user.id !== normalized.id) {
                // Datos estrictamente ligados al usuario anterior.
                useGymStore.getState().reset();
                useAnalyticsStore.getState().reset();
                useShoppingListStore.setState({
                    items: [],
                    loaded: false,
                });
                useWalletStore.getState().logoutWallet();
                useSharedAccountStore.getState().logoutSharedAccount();
                useTagStore.getState().clearTags();
                void useAccountStore.getState().logoutAccount();
            }
            return { user: normalized };
        }),
    isBiometricAuthenticated: false,
    setBiometricAuthenticated: (value: boolean) => set({ isBiometricAuthenticated: value }),

    register: async (user: Pick<UserPrimitives, 'name' | 'username' | 'email' | 'password'>) => {
        const { error } = await secureFetch({
            url: MALET_API_URL + '/users/save',
            method: 'POST',
            body: user,
            setLoading: get().setLoading,
        })

        if (error) {
            get().setError(error);
            return false;
        }

        get().setError(null);
        return true;
    },

    login: async (credentials: { email: string; password: string }) => {
        const { error, response } = await secureFetch<LoginResponse>({
            url: MALET_API_URL + '/users/login',
            method: 'POST',
            body: credentials,
            setLoading: get().setLoading,
        })

        if (error || !response) {
            get().setError(error ?? 'Error al iniciar sesión');
            return false;
        }

        const normalizedUser = normalizeUserVerification(response.user);
        await saveAuthToken(response.access_token);
        get().setToken(response.access_token);
        get().setUser(normalizedUser);
        get().setError(null);
        get().setBiometricAuthenticated(true);

        await BiometricService.askBiometricPermissionAndSave(response.access_token);

        // Cache user for offline access
        await dataCache.set(CACHE_KEYS.USER, normalizedUser);

        // Activate the session
        await useSessionStore.getState().login({
            userId: normalizedUser.id,
            token: response.access_token,
            hasSyncSubscription: true,
        });

        return true;
    },

    loginWithGoogle: async (token: string) => {
        const { error, response } = await secureFetch<LoginResponse>({
            url: MALET_API_URL + '/auth/google/mobile',
            method: 'POST',
            body: { idToken: token },
            setLoading: get().setLoading,
        })

        if (error || !response) {
            get().setError(error ?? 'Error al iniciar sesión con Google');
            return false;
        }

        const normalizedUser = normalizeUserVerification(response.user);
        await saveAuthToken(response.access_token);
        get().setToken(response.access_token);
        get().setUser(normalizedUser);
        get().setError(null);
        get().setBiometricAuthenticated(true);

        await BiometricService.askBiometricPermissionAndSave(response.access_token);

        // Cache user for offline access
        await dataCache.set(CACHE_KEYS.USER, normalizedUser);

        // Activate the session
        await useSessionStore.getState().login({
            userId: normalizedUser.id,
            token: response.access_token,
            hasSyncSubscription: true,
        });

        return true;
    },

    logout: async () => {
        // Invalida respuestas async que sigan en vuelo de la sesión anterior.
        sessionEpoch.bump();

        // La UI se cierra de inmediato; la limpieza de disco sigue en segundo plano.
        set({
            user: {
                id: '',
                name: '',
                username: '',
                email: '',
                created_at: new Date(),
                password: '',
                verified: false,
                verification_type_id: null,
                verification_type: null,
                email_verified: false,
                email_verified_at: null,
            },
            token: null,
            error: null,
            isBiometricAuthenticated: false
        });

        try {
            await useSessionStore.getState().logout();
            await useAccountStore.getState().logoutAccount();
            useWalletStore.getState().logoutWallet();
            useTagStore.getState().clearTags();
            useSharedAccountStore.getState().logoutSharedAccount();
            useShoppingListStore.setState({ items: [], loaded: false });
            useGymStore.getState().reset();
            useAnalyticsStore.getState().reset();
        } catch (e) {
            console.error('[auth.logout] cleanup failed:', e);
        }

        await clearAuthToken();
        await dataCache.clearAll();
        await BiometricService.clearStoredToken();
        return true;
    },

    loginWithBiometrics: async () => {
        const supported = await BiometricService.isSupported();
        if (!supported) {
            get().setError('La biometría no está disponible');
            return false;
        }

        const savedToken = await BiometricService.getStoredToken();
        if (!savedToken) {
            get().setError('Inicia sesión normalmente primero');
            return false;
        }

        const success = await BiometricService.authenticate();
        if (!success) return false;

        get().setLoading(true);
        await saveAuthToken(savedToken);
        get().setToken(savedToken);
        get().setBiometricAuthenticated(true);

        const isValid = await get().verifySession();
        get().setLoading(false);

        if (!isValid) {
            get().setBiometricAuthenticated(false);
            get().setError('La sesión biométrica expiró. Inicia sesión nuevamente.');
            await BiometricService.clearStoredToken();
            return false;
        }

        return true;
    },

    verifySession: async () => {
        let token = await getStoredAuthToken();
        if (!token) {
            return false;
        }

        const { isBiometricAuthenticated, setBiometricAuthenticated } = get();

        if (!isBiometricAuthenticated) {
            const isSupported = await BiometricService.isSupported();
            const hasStoredToken = await BiometricService.hasStoredToken();

            if (isSupported && hasStoredToken) {
                const authenticated = await BiometricService.authenticate();
                if (!authenticated) {
                    return false;
                }

                setBiometricAuthenticated(true);
                const bioToken = await BiometricService.getStoredToken();
                if (bioToken) {
                    token = bioToken;
                    await saveAuthToken(token);
                }
            }
        }

        // Check connectivity before verifying with the server
        const netState = await NetInfo.fetch();
        const isOffline = !netState.isConnected || netState.isInternetReachable === false;

        if (isOffline) {
            // Offline: trust the locally cached session
            const sessionState = useSessionStore.getState();
            if (sessionState.currentUserId && sessionState.token) {
                const cachedUser = await dataCache.get<UserPrimitives>(CACHE_KEYS.USER);
                if (cachedUser) {
                    set({ user: normalizeUserVerification(cachedUser) });
                }
                setAuthTokenCache(token);
                set({
                    token,
                    error: null,
                    isBiometricAuthenticated: true,
                });
                useToastStore.getState().add({
                    type: 'info',
                    message: 'Sin conexión — usando datos locales',
                    duration: 3000,
                });
                return true;
            }
            return false;
        }

        const { error, response, httpError } = await secureFetch<UserPrimitives>({
            url: MALET_API_URL + '/auth/verify',
            method: 'GET',
            setLoading: get().setLoading,
        })

        if (error || !response) {
            const status = httpError?.status;
            const sessionRejected = status === 401 || status === 403;

            if (sessionRejected) {
                await clearAuthToken();
                // Un token biométrico vencido no debe volver a ofrecerse.
                await BiometricService.clearStoredToken();
                set({
                    token: null,
                    isBiometricAuthenticated: false,
                    error: error ?? 'Sesión expirada'
                });
                return false;
            }

            // Error transitorio (red/timeout/500): conserva la sesión y usa
            // el último usuario cacheado para no forzar un login innecesario.
            const cachedUser =
                await dataCache.get<UserPrimitives>(CACHE_KEYS.USER);
            if (cachedUser) {
                setAuthTokenCache(token);
                set({
                    token,
                    error: null,
                    user: normalizeUserVerification(cachedUser),
                    isBiometricAuthenticated: true,
                });
                return true;
            }

            set({ error: error ?? 'Error al verificar sesión' });
            return false;
        }

        const normalizedUser = normalizeUserVerification(response);
        setAuthTokenCache(token);
        set({
            token,
            error: null,
            user: normalizedUser,
            isBiometricAuthenticated: true
        })

        // Cache user for offline access
        await dataCache.set(CACHE_KEYS.USER, normalizedUser);

        // Update session
        await useSessionStore.getState().login({
            userId: normalizedUser.id,
            token,
            hasSyncSubscription: true,
        });

        return true;
    }

}))
