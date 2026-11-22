import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const SECURE_TOKEN_KEY = 'malet_session_token';
const LEGACY_TOKEN_KEY = 'token';

let cachedToken: string | null | undefined;

/**
 * Fuente única del token de sesión.
 * - SecureStore es la fuente principal.
 * - AsyncStorage queda como fallback/migración.
 * - La caché evita leer almacenamiento en cada request.
 */
export async function getStoredAuthToken(): Promise<string | null> {
    if (cachedToken !== undefined) return cachedToken;

    let token: string | null = null;
    try {
        token = await SecureStore.getItemAsync(SECURE_TOKEN_KEY);
    } catch {
        token = null;
    }

    if (!token) {
        try {
            token = await AsyncStorage.getItem(LEGACY_TOKEN_KEY);
        } catch {
            token = null;
        }

        if (token) {
            try {
                await SecureStore.setItemAsync(SECURE_TOKEN_KEY, token);
                await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
            } catch {
                // SecureStore no disponible: se mantiene el fallback.
            }
        }
    }

    cachedToken = token;
    return token;
}

export async function saveAuthToken(token: string): Promise<void> {
    cachedToken = token;
    try {
        await SecureStore.setItemAsync(SECURE_TOKEN_KEY, token);
        await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
    } catch {
        await AsyncStorage.setItem(LEGACY_TOKEN_KEY, token);
    }
}

export async function clearAuthToken(): Promise<void> {
    cachedToken = null;
    try {
        await SecureStore.deleteItemAsync(SECURE_TOKEN_KEY);
    } catch {
        // ignore
    }
    await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
}

/** Mantiene sincronizada la caché cuando otra capa ya leyó/escribió el token. */
export function setCachedAuthToken(token: string | null): void {
    cachedToken = token;
}
