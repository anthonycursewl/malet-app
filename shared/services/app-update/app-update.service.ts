import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import { Linking, Platform } from 'react-native';
import MaletUpdater from '@/modules/malet-updater';
import { MALET_API_URL } from '@/shared/config/malet.config';
import { fetchWithConfig, parseResponse } from '@/shared/http';
import type {
  AndroidUpdateManifest,
  ApkDownloadProgress,
  ApkDownloadResult,
  AppUpdateMode,
  InstalledAppInfo,
  UpdateCheckResult,
} from './types';
import { decideUpdate } from './version';

export const DEFAULT_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.cursewlx.maletapp';

/** Límite defensivo para no llenar el dispositivo ni aceptar respuestas absurdas. */
export const MAX_APK_SIZE_BYTES = 300 * 1024 * 1024;

const UPDATE_ENDPOINT = `${MALET_API_URL}/app/android/update`;
const UPDATE_REQUEST_TIMEOUT_MS = 12_000;

export class AppUpdateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppUpdateError';
  }
}

function readEnv(name: string): string | undefined {
  try {
    const value = (process as unknown as { env?: Record<string, string | undefined> })
      .env?.[name];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Variante de build declarada en `app.config.ts` (`extra.updateMode`) o, como
 * respaldo, en `APP_VARIANT` / `EXPO_PUBLIC_APP_VARIANT`.
 *
 * `null` significa "no declarada" (por ejemplo Expo Go o un dev client sin
 * configurar); en ese caso se confía en el modo que devuelve el backend.
 */
export function getLocalUpdateMode(): AppUpdateMode | null {
  const extra = Constants.expoConfig?.extra as
    | Record<string, unknown>
    | undefined;

  const candidates = [
    extra?.updateMode,
    extra?.appVariant,
    readEnv('EXPO_PUBLIC_APP_VARIANT'),
    readEnv('APP_VARIANT'),
  ];

  for (const candidate of candidates) {
    if (candidate === 'sideload' || candidate === 'playstore' || candidate === 'off') {
      return candidate;
    }
  }
  return null;
}

/**
 * La variante local manda: una build playstore nunca debe descargar ni instalar
 * APKs, aunque el backend (mal configurado) responda `mode: sideload`.
 */
export function applyLocalPolicy(
  manifest: AndroidUpdateManifest
): AndroidUpdateManifest {
  const local = getLocalUpdateMode();

  if (local === 'playstore') {
    return {
      ...manifest,
      mode: 'playstore',
      apkUrl: null,
      sha256: null,
      sizeBytes: null,
    };
  }

  if (local === 'off') {
    return {
      ...manifest,
      enabled: false,
      mode: 'off',
      apkUrl: null,
      sha256: null,
      sizeBytes: null,
    };
  }

  return manifest;
}

export function getInstalledAppInfo(): InstalledAppInfo {
  const constants = Constants as unknown as {
    nativeAppVersion?: string | null;
    nativeBuildVersion?: string | number | null;
  };

  const version =
    (typeof constants.nativeAppVersion === 'string' &&
      constants.nativeAppVersion.trim()) ||
    Constants.expoConfig?.version ||
    '0.0.0';

  const rawBuild =
    constants.nativeBuildVersion ??
    (Constants.expoConfig?.android as { versionCode?: number } | undefined)
      ?.versionCode;

  const parsedBuild =
    typeof rawBuild === 'number'
      ? rawBuild
      : Number.parseInt(String(rawBuild ?? ''), 10);

  return {
    version,
    versionCode: Number.isFinite(parsedBuild) ? Math.max(0, parsedBuild) : 0,
  };
}

export function getConfiguredPlayStoreUrl(): string {
  const extra = Constants.expoConfig?.extra as
    | Record<string, unknown>
    | undefined;
  const configured = extra?.playStoreUrl;
  return typeof configured === 'string' && isHttpsUrl(configured)
    ? configured
    : DEFAULT_PLAY_STORE_URL;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

/** Normaliza y valida el JSON del backend para que la UI nunca reciba basura. */
export function normalizeManifest(raw: unknown): AndroidUpdateManifest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const value = raw as Record<string, unknown>;
  const mode: AppUpdateMode =
    value.mode === 'sideload' ||
    value.mode === 'playstore' ||
    value.mode === 'off'
      ? value.mode
      : 'off';

  const playStoreUrl = asString(value.playStoreUrl, getConfiguredPlayStoreUrl());

  return {
    enabled: value.enabled === true && mode !== 'off',
    mode,
    latestVersion: asString(value.latestVersion, '0.0.0').trim() || '0.0.0',
    latestVersionCode: Math.max(
      0,
      Math.trunc(asNumber(value.latestVersionCode, 0))
    ),
    minSupportedVersion: asNullableString(value.minSupportedVersion),
    apkUrl: asNullableString(value.apkUrl),
    sha256: asNullableString(value.sha256)?.toLowerCase() ?? null,
    sizeBytes:
      asNumber(value.sizeBytes, 0) > 0
        ? Math.trunc(asNumber(value.sizeBytes, 0))
        : null,
    notes: asString(value.notes, ''),
    publishedAt: asString(value.publishedAt, new Date(0).toISOString()),
    playStoreUrl: /^https:\/\//i.test(playStoreUrl)
      ? playStoreUrl
      : DEFAULT_PLAY_STORE_URL,
  };
}

export async function fetchAndroidUpdateManifest(): Promise<AndroidUpdateManifest> {
  const response = await fetchWithConfig(
    UPDATE_ENDPOINT,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
      },
    },
    { timeout: UPDATE_REQUEST_TIMEOUT_MS, retries: 0 }
  );

  const raw = await parseResponse<unknown>(response);
  const manifest = normalizeManifest(raw);

  if (!manifest) {
    throw new AppUpdateError('El servidor devolvió un manifest inválido.');
  }

  return applyLocalPolicy(manifest);
}

export function buildFallbackManifest(
  installed: InstalledAppInfo
): AndroidUpdateManifest {
  const localMode = getLocalUpdateMode() ?? 'off';

  return {
    enabled: localMode !== 'off',
    mode: localMode,
    latestVersion: installed.version,
    latestVersionCode: installed.versionCode,
    minSupportedVersion: null,
    apkUrl: null,
    sha256: null,
    sizeBytes: null,
    notes: '',
    publishedAt: new Date(0).toISOString(),
    playStoreUrl: getConfiguredPlayStoreUrl(),
  };
}

export async function checkForAndroidUpdate(): Promise<UpdateCheckResult> {
  const installed = getInstalledAppInfo();

  if (Platform.OS !== 'android') {
    return {
      manifest: {
        ...buildFallbackManifest(installed),
        enabled: false,
        mode: 'off',
      },
      decision: 'none',
      installed,
      source: 'local',
    };
  }

  try {
    const manifest = await fetchAndroidUpdateManifest();
    return {
      manifest,
      decision: decideUpdate(manifest, installed),
      installed,
      source: 'remote',
    };
  } catch {
    const manifest = buildFallbackManifest(installed);
    return {
      manifest,
      decision: decideUpdate(manifest, installed),
      installed,
      source: 'local',
    };
  }
}

export function isHttpsUrl(value: string | null | undefined): value is string {
  return typeof value === 'string' && /^https:\/\/[^\s]+$/i.test(value);
}

async function removeQuietly(uri: string): Promise<void> {
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    // La limpieza es best-effort.
  }
}

/**
 * Descarga el APK en la caché de la app, comprueba tamaño y SHA-256 (si el
 * backend lo publica) y devuelve la URI local lista para instalar.
 *
 * Nunca se llama en la variante playstore: `applyLocalPolicy` fuerza el modo
 * playstore y aquí se vuelve a comprobar antes de tocar la red.
 */
export async function downloadAndVerifyApk(
  manifest: AndroidUpdateManifest,
  onProgress?: (progress: ApkDownloadProgress) => void
): Promise<ApkDownloadResult> {
  if (getLocalUpdateMode() === 'playstore') {
    throw new AppUpdateError(
      'Esta build se actualiza desde Google Play; no se descargan APKs.'
    );
  }
  if (!manifest.enabled || manifest.mode !== 'sideload') {
    throw new AppUpdateError('El servidor no ofrece una descarga directa del APK.');
  }
  if (!isHttpsUrl(manifest.apkUrl)) {
    throw new AppUpdateError('La URL del APK debe usar HTTPS.');
  }
  if (manifest.sizeBytes !== null && manifest.sizeBytes > MAX_APK_SIZE_BYTES) {
    throw new AppUpdateError('El APK supera el tamaño máximo permitido.');
  }

  const cacheDirectory = FileSystem.cacheDirectory;
  if (!cacheDirectory) {
    throw new AppUpdateError('La caché de la app no está disponible.');
  }

  const safeVersion = manifest.latestVersion.replace(/[^0-9A-Za-z._-]/g, '_');
  const directory = `${cacheDirectory}malet-updates/`;
  const fileUri = `${directory}malet-${safeVersion}-${manifest.latestVersionCode}.apk`;

  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  await removeQuietly(fileUri);

  const download = FileSystem.createDownloadResumable(
    manifest.apkUrl,
    fileUri,
    { headers: { Accept: 'application/octet-stream' } },
    (data) => {
      const totalBytes = data.totalBytesExpectedToWrite;
      const bytesWritten = data.totalBytesWritten;
      onProgress?.({
        bytesWritten,
        totalBytes,
        ratio:
          totalBytes > 0
            ? Math.min(1, Math.max(0, bytesWritten / totalBytes))
            : 0,
      });
    }
  );

  let downloadResult: FileSystem.FileSystemDownloadResult | undefined;
  try {
    downloadResult = await download.downloadAsync();
  } catch {
    await removeQuietly(fileUri);
    throw new AppUpdateError(
      'No se pudo descargar la actualización. Revisa tu conexión e inténtalo de nuevo.'
    );
  }

  if (!downloadResult?.uri) {
    await removeQuietly(fileUri);
    throw new AppUpdateError('La descarga no devolvió un archivo válido.');
  }
  if (downloadResult.status < 200 || downloadResult.status >= 300) {
    await removeQuietly(fileUri);
    throw new AppUpdateError(
      `El servidor respondió ${downloadResult.status} al descargar el APK.`
    );
  }

  const info = await FileSystem.getInfoAsync(fileUri);
  if (!info.exists || !info.size || info.size <= 0) {
    await removeQuietly(fileUri);
    throw new AppUpdateError('El APK descargado está vacío o corrupto.');
  }
  if (info.size > MAX_APK_SIZE_BYTES) {
    await removeQuietly(fileUri);
    throw new AppUpdateError('El APK supera el tamaño máximo permitido.');
  }
  if (manifest.sizeBytes !== null && info.size !== manifest.sizeBytes) {
    await removeQuietly(fileUri);
    throw new AppUpdateError(
      'El tamaño del APK no coincide con el publicado por el servidor.'
    );
  }

  if (manifest.sha256) {
    if (!MaletUpdater) {
      await removeQuietly(fileUri);
      throw new AppUpdateError(
        'No se pudo verificar el APK: esta build no incluye el verificador nativo.'
      );
    }

    let actualSha: string;
    try {
      actualSha = (
        MaletUpdater.sha256Async
          ? await MaletUpdater.sha256Async(fileUri)
          : MaletUpdater.sha256(fileUri)
      ).toLowerCase();
    } catch {
      await removeQuietly(fileUri);
      throw new AppUpdateError('No se pudo calcular el SHA-256 del APK.');
    }

    if (actualSha !== manifest.sha256.toLowerCase()) {
      await removeQuietly(fileUri);
      throw new AppUpdateError(
        'La firma SHA-256 del APK no coincide. Instalación cancelada.'
      );
    }
  }

  return { uri: fileUri, sizeBytes: info.size };
}

export type InstallStartResult =
  | 'started'
  | 'needs-permission'
  | 'unavailable';

/**
 * Lanza el instalador del sistema. En Android 8+ puede devolver
 * `needs-permission`; la UI muestra el Alert y abre los ajustes.
 */
export function installApkFile(uri: string): InstallStartResult {
  if (!MaletUpdater) return 'unavailable';
  if (!MaletUpdater.canRequestPackageInstalls()) return 'needs-permission';

  MaletUpdater.installApk(uri);
  return 'started';
}

export function openInstallPermissionSettings(): void {
  MaletUpdater?.openUnknownSourcesSettings();
}

export function canRequestPackageInstalls(): boolean {
  return MaletUpdater?.canRequestPackageInstalls() ?? false;
}

export async function openPlayStore(
  playStoreUrl: string = getConfiguredPlayStoreUrl()
): Promise<boolean> {
  const httpsUrl = isHttpsUrl(playStoreUrl)
    ? playStoreUrl
    : getConfiguredPlayStoreUrl();
  const packageId = /[?&]id=([A-Za-z0-9._]+)/.exec(httpsUrl)?.[1];

  if (packageId) {
    const marketUrl = `market://details?id=${packageId}`;
    try {
      if (await Linking.canOpenURL(marketUrl)) {
        await Linking.openURL(marketUrl);
        return true;
      }
    } catch {
      // fallback a https
    }
  }

  try {
    await Linking.openURL(httpsUrl);
    return true;
  } catch {
    return false;
  }
}
