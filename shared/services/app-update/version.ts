import type {
  AndroidUpdateManifest,
  AppUpdateDecision,
  InstalledAppInfo,
} from './types';

/**
 * Comparación semver deliberadamente simple pero correcta para versiones
 * numéricas tipo `1.2.10 > 1.2.9`. Ignora prefijos `v`, metadatos `+build` y
 * sufijos de prerelease (`-beta.1`) para decidir qué es más nuevo.
 */
export function parseVersion(value: string): number[] {
  return value
    .trim()
    .replace(/^v/i, '')
    .split('+')[0]
    .split('-')[0]
    .split('.')
    .map((part) => {
      const match = /^\d+/.exec(part);
      return match ? Number(match[0]) : 0;
    });
}

/** Devuelve -1, 0 o 1. `1.2.10` > `1.2.9`; `1.2` === `1.2.0`. */
export function compareVersions(left: string, right: string): number {
  const a = parseVersion(left);
  const b = parseVersion(right);
  const length = Math.max(a.length, b.length, 3);

  for (let index = 0; index < length; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference > 0 ? 1 : -1;
  }
  return 0;
}

export function isVersionOlder(
  installedVersion: string,
  referenceVersion: string
): boolean {
  return compareVersions(installedVersion, referenceVersion) < 0;
}

/**
 * Decide si la app debe actualizarse.
 *
 * - `forced`: la versión instalada es menor que `minSupportedVersion`.
 * - `optional`: hay una versión/versionCode más nueva.
 * - `none`: no hay nada que hacer.
 */
export function decideUpdate(
  manifest: AndroidUpdateManifest,
  installed: InstalledAppInfo
): AppUpdateDecision {
  if (!manifest.enabled || manifest.mode === 'off') return 'none';

  if (
    manifest.minSupportedVersion &&
    isVersionOlder(installed.version, manifest.minSupportedVersion)
  ) {
    return 'forced';
  }

  const versionComparison = compareVersions(
    manifest.latestVersion,
    installed.version
  );
  const isNewerVersion = versionComparison > 0;
  const isNewerBuild =
    versionComparison === 0 &&
    manifest.latestVersionCode > installed.versionCode;

  return isNewerVersion || isNewerBuild ? 'optional' : 'none';
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const rounded = value >= 100 || unitIndex === 0 ? Math.round(value) : value.toFixed(1);
  return `${rounded} ${units[unitIndex]}`;
}
