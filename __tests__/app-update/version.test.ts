import {
  compareVersions,
  decideUpdate,
  formatBytes,
} from '../../shared/services/app-update/version';
import type { AndroidUpdateManifest } from '../../shared/services/app-update/types';

/**
 * El proyecto no instala @types/jest (el script `npm test` usa un runner
 * propio), así que declaramos el mínimo necesario para que `tsc --noEmit` no
 * marque este archivo.
 */
declare function describe(name: string, fn: () => void): void;
declare function it(name: string, fn: () => void): void;
declare function expect(actual: unknown): { toBe(expected: unknown): void };

function manifest(
  overrides: Partial<AndroidUpdateManifest> = {}
): AndroidUpdateManifest {
  return {
    enabled: true,
    mode: 'sideload',
    latestVersion: '1.2.0',
    latestVersionCode: 12,
    minSupportedVersion: null,
    apkUrl: 'https://cdn.malet.app/releases/malet.apk',
    sha256: null,
    sizeBytes: null,
    notes: '',
    publishedAt: '2026-01-01T00:00:00.000Z',
    playStoreUrl:
      'https://play.google.com/store/apps/details?id=com.cursewlx.maletapp',
    ...overrides,
  };
}

describe('compareVersions', () => {
  it('compares numeric segments, not strings', () => {
    expect(compareVersions('1.2.10', '1.2.9')).toBe(1);
    expect(compareVersions('1.2.9', '1.2.10')).toBe(-1);
  });

  it('treats missing segments as zero', () => {
    expect(compareVersions('1.2', '1.2.0')).toBe(0);
    expect(compareVersions('1.2.1', '1.2')).toBe(1);
  });

  it('ignores v prefix, build metadata and prerelease suffix', () => {
    expect(compareVersions('v2.0.0', '2.0.0')).toBe(0);
    expect(compareVersions('2.0.0+42', '2.0.0')).toBe(0);
    expect(compareVersions('2.0.0-beta.3', '2.0.0')).toBe(0);
  });

  it('handles non numeric input defensively', () => {
    expect(compareVersions('', '0.0.0')).toBe(0);
    expect(compareVersions('abc', '1.0.0')).toBe(-1);
  });
});

describe('decideUpdate', () => {
  it('returns none when updates are disabled or mode is off', () => {
    expect(decideUpdate(manifest({ enabled: false }), {
      version: '1.0.0',
      versionCode: 1,
    })).toBe('none');
    expect(decideUpdate(manifest({ mode: 'off' }), {
      version: '1.0.0',
      versionCode: 1,
    })).toBe('none');
  });

  it('returns optional when there is a newer version', () => {
    expect(
      decideUpdate(manifest({ latestVersion: '1.2.0' }), {
        version: '1.1.9',
        versionCode: 11,
      })
    ).toBe('optional');
  });

  it('returns optional when only the versionCode is newer', () => {
    expect(
      decideUpdate(manifest({ latestVersion: '1.2.0', latestVersionCode: 13 }), {
        version: '1.2.0',
        versionCode: 12,
      })
    ).toBe('optional');
  });

  it('returns forced when the installed version is below minSupportedVersion', () => {
    expect(
      decideUpdate(
        manifest({ latestVersion: '2.0.0', minSupportedVersion: '1.5.0' }),
        { version: '1.4.9', versionCode: 9 }
      )
    ).toBe('forced');
  });

  it('does not offer a downgrade', () => {
    expect(
      decideUpdate(
        manifest({ latestVersion: '1.0.0', latestVersionCode: 10 }),
        { version: '1.5.0', versionCode: 15 }
      )
    ).toBe('none');
  });
});

describe('formatBytes', () => {
  it('formats sizes for the UI', () => {
    expect(formatBytes(0)).toBe('');
    expect(formatBytes(900)).toBe('900 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(12 * 1024 * 1024)).toBe('12.0 MB');
  });
});
