import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import i18n from '@/shared/i18n';
import {
  detectDeviceLanguage,
  isAppLanguage,
  type AppLanguage,
} from '@/shared/i18n/language';

const STORAGE_KEY = '@malet_language';

interface LanguageState {
  language: AppLanguage;
  hydrated: boolean;
  setLanguage: (language: AppLanguage) => Promise<void>;
  hydrate: () => Promise<void>;
}

let hydrationPromise: Promise<void> | null = null;

/**
 * Preferencia guardada > locale del dispositivo > español. El cambio se
 * persiste en AsyncStorage y se aplica a i18next al instante.
 */
export const useLanguageStore = create<LanguageState>((set, get) => ({
  language: detectDeviceLanguage(),
  hydrated: false,

  hydrate: () => {
    if (get().hydrated) return Promise.resolve();
    if (hydrationPromise) return hydrationPromise;

    hydrationPromise = (async () => {
      let language = detectDeviceLanguage();

      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (isAppLanguage(stored)) language = stored;
      } catch {
        // Sin preferencia guardada: se mantiene el idioma del dispositivo.
      }

      try {
        await i18n.changeLanguage(language);
      } catch {
        // i18next ya está inicializado con un idioma válido.
      }

      set({ language, hydrated: true });
    })();

    return hydrationPromise;
  },

  setLanguage: async (language: AppLanguage) => {
    if (!isAppLanguage(language)) return;

    set({ language });

    try {
      await i18n.changeLanguage(language);
    } catch {
      // El estado local ya refleja el idioma elegido.
    }

    try {
      await AsyncStorage.setItem(STORAGE_KEY, language);
    } catch {
      // La preferencia se mantiene en memoria aunque falle el guardado.
    }
  },
}));
