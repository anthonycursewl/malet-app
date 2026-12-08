import { useFonts } from 'expo-font';
import { router, SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import '../shared/i18n';
import { AppProvider } from '../components/AppProvider';
import UpdateAvailableModal from '../components/app-update/UpdateAvailableModal';
import { useAuthStore } from '../shared/stores/useAuthStore';
import { useAppUpdateStore } from '../shared/stores/useAppUpdateStore';
import { useGarzonStore } from '../shared/stores/useGarzonStore';
import { useLanguageStore } from '../shared/stores/useLanguageStore';
import { useSessionStore } from '../shared/stores/useSessionStore';
import { offlineQueue } from '../shared/offline/offlineQueue';
import { useAccountStore } from '../shared/stores/useAccountStore';
import { useTagStore } from '../shared/stores/useTagStore';
import { useWalletStore } from '../shared/stores/useWalletStore';
import { useSharedAccountStore } from '../shared/stores/useSharedAccountStore';
import { useSubscriptionsStore } from '../shared/stores/useSubscriptionsStore';
import { syncSubscriptionNotifications } from '../shared/services/subscriptions/subscriptionNotifications';
import { getStoredAuthToken } from '../shared/services/auth/tokenStorage';
import { subscribeSessionExpired } from '../shared/session/authEvents';
SplashScreen.preventAutoHideAsync();

async function flushOfflineQueue() {
    const count = await offlineQueue.getCount();
    if (count === 0) return;
    const result = await offlineQueue.flush();
    if (result.success > 0) {
        const userId = useSessionStore.getState().currentUserId;
        if (userId) {
            const accountState = useAccountStore.getState();
            if (accountState.accounts.length > 0) {
                accountState.getAllAccountsByUserId({ refresh: true });
            }
            useTagStore.getState().loadTags();
            const walletState = useWalletStore.getState();
            if (walletState.previewTransactions.length > 0) {
                useAccountStore.getState().accounts.forEach((a) => {
                    walletState.getPreviewTransactions(a.id);
                });
            }
            useSharedAccountStore.getState().getSharedAccounts(undefined, { refresh: true });
        }
    }
}

async function onReconnect() {
    await flushOfflineQueue();
}

export default function RootLayout() {
    const [fontsLoaded, error] = useFonts({
        Onest: require('../assets/fonts/Onest.ttf'),
    });

    const restoreGarzonSession = useGarzonStore((state) => state.restoreSession);
    const hydrateSession = useSessionStore((state) => state.hydrate);
    const checkForAppUpdate = useAppUpdateStore((state) => state.checkForUpdate);
    const languageHydrated = useLanguageStore((state) => state.hydrated);
    const language = useLanguageStore((state) => state.language);
    const hydrateLanguage = useLanguageStore((state) => state.hydrate);
    const appState = useRef(AppState.currentState);
    const didHydrateRef = useRef(false);

    useEffect(() => {
        void hydrateLanguage();
    }, [hydrateLanguage]);

    useEffect(() => {
        return subscribeSessionExpired(() => {
            void useAuthStore.getState().logout();
            router.replace('/');
        });
    }, []);

    useEffect(() => {
        if (error) {
            console.error("Error al cargar las fuentes", error);
            SplashScreen.hideAsync();
            return;
        }

        if (!fontsLoaded || !languageHydrated) {
            return;
        }

        // La sesión y el idioma se hidratan una sola vez; el listener de red
        // se vuelve a suscribir si cambia alguna dependencia.
        if (!didHydrateRef.current) {
            didHydrateRef.current = true;
            // Calienta el token antes de que Notes/Wallet disparen su primer
            // fetch; evita una lectura de SecureStore dentro de la petición.
            void getStoredAuthToken();
            hydrateSession();
            restoreGarzonSession();
            SplashScreen.hideAsync();
        }

        const unsubNet = NetInfo.addEventListener((state) => {
            if (state.isConnected) {
                onReconnect();
            }
        });

        return () => {
            unsubNet();
        };
    }, [
        fontsLoaded,
        error,
        languageHydrated,
        restoreGarzonSession,
        hydrateSession,
    ]);

    useEffect(() => {
        if (fontsLoaded && !error) {
            // Chequeo silencioso: si falla o no hay nada publicado, no molesta.
            void checkForAppUpdate();
        }
    }, [fontsLoaded, error, checkForAppUpdate]);

    useEffect(() => {
        if (!languageHydrated) return;
        // Los recordatorios guardan el texto al programarse; al cambiar de
        // idioma hay que reprogramarlos con las cadenas actuales.
        void syncSubscriptionNotifications(
            useSubscriptionsStore.getState().subscriptions
        );
    }, [language, languageHydrated]);

    useEffect(() => {
        const sub = AppState.addEventListener('change', (next) => {
            if (appState.current.match(/inactive|background/) && next === 'active') {
                NetInfo.fetch().then((state) => {
                    if (state.isConnected) {
                        onReconnect();
                    }
                });
            }
            appState.current = next;
        });
        return () => sub.remove();
    }, []);

    if (!fontsLoaded || error || !languageHydrated) {
        return null;
    }

    return (
        <AppProvider>
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false }} />
            <UpdateAvailableModal />
        </AppProvider>
    );
}
