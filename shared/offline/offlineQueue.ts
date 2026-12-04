import AsyncStorage from '@react-native-async-storage/async-storage';
import { secureFetchOrThrow } from '../http/secureFetch';
import { MALET_API_URL } from '../config/malet.config';
import { useSessionStore } from '../stores/useSessionStore';

const LEGACY_QUEUE_KEY = '@offline_queue';
const QUEUE_PREFIX = '@offline_queue:';

export interface OfflineOp {
    id: string;
    /** Dueño de la operación. Nunca se ejecuta con la sesión de otra persona. */
    userId: string;
    entityType: string;
    action: 'create' | 'update' | 'delete' | 'restore' | 'balance';
    payload: any;
    createdAt: string;
}

function generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

const currentUserId = (): string | null =>
    useSessionStore.getState().currentUserId;

const queueKey = (userId: string): string => `${QUEUE_PREFIX}${userId}`;

async function readQueue(userId: string): Promise<OfflineOp[]> {
    try {
        const raw = await AsyncStorage.getItem(queueKey(userId));
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

async function writeQueue(userId: string, ops: OfflineOp[]): Promise<void> {
    if (ops.length === 0) {
        await AsyncStorage.removeItem(queueKey(userId));
        return;
    }
    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(ops));
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

function endpointFor(
    entityType: string,
    action: string,
    payload?: any
): { url: string; method: HttpMethod } {
    switch (entityType) {
        case 'accounts':
            if (action === 'create') return { url: `${MALET_API_URL}/accounts/create`, method: 'POST' };
            if (action === 'update') return { url: `${MALET_API_URL}/accounts/${payload?.id}`, method: 'PUT' };
            if (action === 'delete') return { url: `${MALET_API_URL}/accounts/${payload?.id}`, method: 'DELETE' };
            if (action === 'restore') return { url: `${MALET_API_URL}/accounts/${payload?.id}/restore`, method: 'PUT' };
            if (action === 'balance') return { url: `${MALET_API_URL}/accounts/${payload?.id}/balance`, method: 'PATCH' };
            return { url: `${MALET_API_URL}/accounts/${payload?.id}`, method: 'PUT' };
        case 'transactions':
            if (action === 'create') return { url: `${MALET_API_URL}/transactions/save`, method: 'POST' };
            if (action === 'update') return { url: `${MALET_API_URL}/transactions/${payload?.id}`, method: 'PUT' };
            if (action === 'delete') return { url: `${MALET_API_URL}/transactions/${payload?.id}`, method: 'DELETE' };
            return { url: `${MALET_API_URL}/transactions/${payload?.id}`, method: 'PUT' };
        case 'transaction_tag':
        case 'tags':
            if (action === 'create') return { url: `${MALET_API_URL}/tags`, method: 'POST' };
            if (action === 'update') return { url: `${MALET_API_URL}/tags/${payload?.id}`, method: 'PUT' };
            if (action === 'delete') return { url: `${MALET_API_URL}/tags/${payload?.id}`, method: 'DELETE' };
            return { url: `${MALET_API_URL}/tags/${payload?.id}`, method: 'PUT' };
        case 'shared_accounts':
            if (action === 'create') return { url: `${MALET_API_URL}/shared/accounts`, method: 'POST' };
            if (action === 'restore') return { url: `${MALET_API_URL}/shared/accounts/${payload?.id}/restore`, method: 'PUT' };
            if (action === 'delete') {
                if (payload?.hard) {
                    return { url: `${MALET_API_URL}/shared/accounts/${payload?.id}/hard`, method: 'DELETE' };
                }
                return { url: `${MALET_API_URL}/shared/accounts/${payload?.id}`, method: 'DELETE' };
            }
            return { url: `${MALET_API_URL}/shared/accounts/${payload?.id}`, method: 'PUT' };
        case 'transaction_tag_assignments':
        case 'transaction_tag_assignment':
            if (action === 'create') return { url: `${MALET_API_URL}/tags/transactions/${payload?.transaction_id}`, method: 'POST' };
            if (action === 'delete') return { url: `${MALET_API_URL}/tags/${payload?.tag_id}/transactions/${payload?.transaction_id}`, method: 'DELETE' };
            return { url: `${MALET_API_URL}/tags/transactions/${payload?.transaction_id}`, method: 'POST' };
        default:
            throw new Error(`Unknown entity type: ${entityType}`);
    }
}

let flushing = false;

export const offlineQueue = {
    getPending: async (): Promise<OfflineOp[]> => {
        const userId = currentUserId();
        return userId ? readQueue(userId) : [];
    },

    enqueue: async (
        op: Omit<OfflineOp, 'id' | 'createdAt' | 'userId'>
    ): Promise<void> => {
        const userId = currentUserId();
        if (!userId) {
            // Sin sesión no hay dueño seguro para la operación.
            return;
        }

        const pending = await readQueue(userId);
        pending.push({
            ...op,
            id: generateId(),
            userId,
            createdAt: new Date().toISOString(),
        });
        await writeQueue(userId, pending);
    },

    /** Borra únicamente la cola del usuario actual. */
    clear: async (): Promise<void> => {
        const userId = currentUserId();
        if (userId) {
            await AsyncStorage.removeItem(queueKey(userId));
            return;
        }
        await AsyncStorage.removeItem(LEGACY_QUEUE_KEY);
    },

    flush: async (): Promise<{
        success: number;
        failed: { id: string; error: string }[];
    }> => {
        if (flushing) return { success: 0, failed: [] };

        const userId = currentUserId();
        if (!userId) return { success: 0, failed: [] };

        flushing = true;
        try {
            const pending = await readQueue(userId);
            if (pending.length === 0) return { success: 0, failed: [] };

            const failed: { id: string; error: string }[] = [];
            const successfulIds = new Set<string>();

            for (const op of pending) {
                // La sesión pudo cambiar durante el proceso.
                if (currentUserId() !== userId) break;

                try {
                    const { url, method } = endpointFor(
                        op.entityType,
                        op.action,
                        op.payload
                    );
                    const body = op.action !== 'delete' ? op.payload : undefined;
                    await secureFetchOrThrow({ url, method, body });
                    successfulIds.add(op.id);
                } catch (e: any) {
                    failed.push({
                        id: op.id,
                        error: e?.message ?? 'Unknown error',
                    });
                }
            }

            // Releer para no borrar operaciones encoladas mientras se hacía flush.
            const remaining = (await readQueue(userId)).filter(
                (op) => !successfulIds.has(op.id)
            );
            await writeQueue(userId, remaining);

            return { success: successfulIds.size, failed };
        } finally {
            flushing = false;
        }
    },

    getCount: async (): Promise<number> => {
        const userId = currentUserId();
        if (!userId) return 0;
        return (await readQueue(userId)).length;
    },
};
