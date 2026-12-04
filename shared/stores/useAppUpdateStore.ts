import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { create } from 'zustand';
import {
  checkForAndroidUpdate,
  canRequestPackageInstalls,
  downloadAndVerifyApk,
  getInstalledAppInfo,
  getLocalUpdateMode,
  installApkFile,
  openPlayStore,
} from '@/shared/services/app-update';
import type {
  AndroidUpdateManifest,
  ApkDownloadProgress,
  AppUpdateDecision,
  AppUpdateMode,
  AppUpdateStatus,
  InstalledAppInfo,
} from '@/shared/services/app-update';

const DISMISSED_KEY = '@malet/app-update/dismissed-v1';
const AUTO_CHECK_INTERVAL_MS = 5 * 60 * 1000;

const EMPTY_PROGRESS: ApkDownloadProgress = {
  bytesWritten: 0,
  totalBytes: 0,
  ratio: 0,
};

export type StartUpdateResult =
  | 'started'
  | 'store'
  | 'needs-permission'
  | 'none'
  | 'failed';

interface CheckOptions {
  manual?: boolean;
}

interface AppUpdateState {
  status: AppUpdateStatus;
  manifest: AndroidUpdateManifest | null;
  decision: AppUpdateDecision;
  installed: InstalledAppInfo;
  lastCheckedAt: number | null;
  error: string | null;
  progress: ApkDownloadProgress;
  downloadedUri: string | null;
  modalVisible: boolean;
  awaitingInstallPermission: boolean;

  checkForUpdate: (options?: CheckOptions) => Promise<void>;
  startUpdate: () => Promise<StartUpdateResult>;
  installDownloaded: () => Promise<StartUpdateResult>;
  dismissModal: () => void;
  reset: () => void;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return 'Ocurrió un error inesperado al actualizar la app.';
}

function dismissedKey(
  manifest: AndroidUpdateManifest | null
): string | null {
  if (!manifest) return null;
  return `${manifest.latestVersion}:${manifest.latestVersionCode}`;
}

export const useAppUpdateStore = create<AppUpdateState>((set, get) => ({
  status: 'idle',
  manifest: null,
  decision: 'none',
  installed: getInstalledAppInfo(),
  lastCheckedAt: null,
  error: null,
  progress: EMPTY_PROGRESS,
  downloadedUri: null,
  modalVisible: false,
  awaitingInstallPermission: false,

  checkForUpdate: async (options = {}) => {
    const state = get();

    if (Platform.OS !== 'android') {
      set({ status: 'idle', decision: 'none', modalVisible: false });
      return;
    }

    if (
      state.status === 'checking' ||
      state.status === 'downloading' ||
      state.status === 'installing'
    ) {
      return;
    }

    if (
      !options.manual &&
      state.lastCheckedAt !== null &&
      Date.now() - state.lastCheckedAt < AUTO_CHECK_INTERVAL_MS
    ) {
      return;
    }

    set({ status: 'checking', error: null });

    const result = await checkForAndroidUpdate();
    const installed = result.installed;

    let dismissed: string | null = null;
    try {
      dismissed = await AsyncStorage.getItem(DISMISSED_KEY);
    } catch {
      dismissed = null;
    }

    const key = dismissedKey(result.manifest);
    const isDismissed =
      result.decision === 'optional' && key !== null && dismissed === key;

    const localError =
      result.source === 'local' && options.manual
        ? 'No se pudo consultar el servidor de actualizaciones. Se muestra el modo configurado en esta build.'
        : null;

    set({
      manifest: result.manifest,
      decision: result.decision,
      installed,
      lastCheckedAt: Date.now(),
      status: result.decision === 'none' ? 'idle' : 'available',
      error: localError,
      progress: EMPTY_PROGRESS,
      downloadedUri: null,
      awaitingInstallPermission: false,
      modalVisible: result.decision !== 'none' && !isDismissed,
    });
  },

  startUpdate: async () => {
    const state = get();
    const manifest = state.manifest;

    if (!manifest || state.decision === 'none') return 'none';
    if (state.status === 'downloading' || state.status === 'installing') {
      return 'none';
    }

    const localMode = getLocalUpdateMode();
    if (manifest.mode === 'playstore' || localMode === 'playstore') {
      const opened = await openPlayStore(manifest.playStoreUrl);
      if (!opened) {
        set({
          status: 'error',
          error: 'No se pudo abrir la ficha de Google Play.',
        });
        return 'failed';
      }
      return 'store';
    }

    if (manifest.mode !== 'sideload' || localMode === 'off') {
      set({
        status: 'error',
        error: 'Esta build no admite la instalación directa de APKs.',
      });
      return 'failed';
    }

    if (state.downloadedUri) {
      return get().installDownloaded();
    }

    set({
      status: 'downloading',
      error: null,
      progress: EMPTY_PROGRESS,
      awaitingInstallPermission: false,
    });

    try {
      const download = await downloadAndVerifyApk(manifest, (progress) => {
        if (get().status === 'downloading') {
          set({ progress });
        }
      });

      set({
        downloadedUri: download.uri,
        status: 'ready',
        progress: {
          bytesWritten: download.sizeBytes,
          totalBytes: download.sizeBytes,
          ratio: 1,
        },
      });

      return get().installDownloaded();
    } catch (error) {
      set({ status: 'error', error: errorMessage(error) });
      return 'failed';
    }
  },

  installDownloaded: async () => {
    const state = get();
    const uri = state.downloadedUri;

    if (!uri) return 'none';
    if (getLocalUpdateMode() === 'playstore') {
      set({
        status: 'error',
        error: 'Esta build se actualiza desde Google Play.',
      });
      return 'failed';
    }

    set({ status: 'installing', error: null });

    try {
      const result = installApkFile(uri);

      if (result === 'unavailable') {
        set({
          status: 'error',
          error:
            'Esta build no incluye el instalador de APKs. Genera una build sideload para actualizar desde la app.',
        });
        return 'failed';
      }

      if (result === 'needs-permission') {
        set({ status: 'ready', awaitingInstallPermission: true });
        return 'needs-permission';
      }

      set({ awaitingInstallPermission: false });
      return 'started';
    } catch (error) {
      set({ status: 'error', error: errorMessage(error) });
      return 'failed';
    }
  },

  dismissModal: () => {
    const { decision, manifest } = get();
    set({ modalVisible: false });

    if (decision === 'optional') {
      const key = dismissedKey(manifest);
      if (key) {
        void AsyncStorage.setItem(DISMISSED_KEY, key).catch(() => undefined);
      }
    }
  },

  reset: () =>
    set({
      status: 'idle',
      manifest: null,
      decision: 'none',
      installed: getInstalledAppInfo(),
      lastCheckedAt: null,
      error: null,
      progress: EMPTY_PROGRESS,
      downloadedUri: null,
      modalVisible: false,
      awaitingInstallPermission: false,
    }),
}));

/**
 * Al volver de los ajustes de "instalar apps desconocidas" reintenta la
 * instalación; si el usuario canceló el instalador, deja la app en `ready`
 * para que pueda reintentar manualmente.
 */
AppState.addEventListener('change', (nextState) => {
  if (nextState !== 'active') return;

  const state = useAppUpdateStore.getState();

  if (state.awaitingInstallPermission && state.downloadedUri) {
    if (canRequestPackageInstalls()) {
      void state.installDownloaded();
    } else {
      useAppUpdateStore.setState({ awaitingInstallPermission: false });
    }
    return;
  }

  if (state.status === 'installing') {
    useAppUpdateStore.setState({
      status: state.downloadedUri ? 'ready' : 'idle',
    });
  }
});

/** Helper de UI: modo efectivo que debe mostrarse en Ajustes. */
export function getEffectiveUpdateMode(
  manifest: AndroidUpdateManifest | null
): AppUpdateMode {
  if (manifest && manifest.enabled) return manifest.mode;
  return getLocalUpdateMode() ?? manifest?.mode ?? 'off';
}
