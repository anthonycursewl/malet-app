type SessionExpiredListener = () => void;

const listeners = new Set<SessionExpiredListener>();
let lastNotifiedAt = 0;

/**
 * Un 401 autenticado significa que el token ya no sirve. Varias peticiones
 * pueden fallar al mismo tiempo; se notifica una sola vez para no repetir el
 * logout ni la navegación.
 */
export function notifySessionExpired(): void {
    const now = Date.now();
    if (now - lastNotifiedAt < 1000) return;
    lastNotifiedAt = now;

    for (const listener of listeners) {
        try {
            listener();
        } catch {
            // Un listener no debe impedir que se limpien las demás capas.
        }
    }
}

export function subscribeSessionExpired(listener: SessionExpiredListener): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}
