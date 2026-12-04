export type AppUpdateMode = 'sideload' | 'playstore' | 'off';

export type AppUpdateDecision = 'none' | 'optional' | 'forced';

export type AppUpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'installing'
  | 'error';

/** Contrato exacto de `GET /app/android/update`. */
export interface AndroidUpdateManifest {
  enabled: boolean;
  mode: AppUpdateMode;
  latestVersion: string;
  latestVersionCode: number;
  minSupportedVersion: string | null;
  apkUrl: string | null;
  sha256: string | null;
  sizeBytes: number | null;
  notes: string;
  publishedAt: string;
  playStoreUrl: string;
}

export interface InstalledAppInfo {
  version: string;
  versionCode: number;
}

export interface UpdateCheckResult {
  manifest: AndroidUpdateManifest;
  decision: AppUpdateDecision;
  installed: InstalledAppInfo;
  source: 'remote' | 'local';
}

export interface ApkDownloadProgress {
  bytesWritten: number;
  totalBytes: number;
  /** 0..1; 0 cuando el servidor no envía Content-Length. */
  ratio: number;
}

export interface ApkDownloadResult {
  uri: string;
  sizeBytes: number;
}
