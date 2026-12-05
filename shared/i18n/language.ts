import { getLocales } from 'expo-localization';

export type AppLanguage = 'es' | 'en';

export const SUPPORTED_LANGUAGES: readonly AppLanguage[] = ['es', 'en'];

export function isAppLanguage(value: unknown): value is AppLanguage {
  return value === 'es' || value === 'en';
}

/**
 * Idioma del dispositivo. Cualquier locale que empiece por `es` se trata como
 * español; el resto cae en inglés. Sin locale disponible, la app usa español.
 */
export function detectDeviceLanguage(): AppLanguage {
  try {
    const code = getLocales()[0]?.languageCode?.trim().toLowerCase();
    if (!code) return 'es';
    return code.startsWith('es') ? 'es' : 'en';
  } catch {
    return 'es';
  }
}
