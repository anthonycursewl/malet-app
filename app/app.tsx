import { Redirect } from 'expo-router';
import { useSessionStore } from '@/shared/stores/useSessionStore';

/**
 * App Link `https://app.malet.app/app`.
 *
 * Abre el dashboard si ya hay una sesión hidratada; si no, deja al usuario en
 * el login (`/`). No renderiza una pantalla propia para no duplicar el flujo.
 */
export default function AppRedirect() {
    const hydrated = useSessionStore((state) => state.hydrated);
    const currentUserId = useSessionStore((state) => state.currentUserId);

    if (!hydrated) return null;

    return (
        <Redirect
            href={(currentUserId ? '/dashboard/dashboard' : '/') as any}
        />
    );
}
