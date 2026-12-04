import { requireOptionalNativeModule } from 'expo-modules-core';

/**
 * Interfaz nativa del módulo local `malet-updater`.
 *
 * El módulo solo se enlaza en builds nativas de Android. En Expo Go o web
 * `requireOptionalNativeModule` devuelve `null` y la capa de servicio lo trata
 * como "instalador no disponible" sin romper la app.
 */
export interface MaletUpdaterNativeModule {
  /** Android 8+: true si la app puede instalar paquetes desconocidos. */
  canRequestPackageInstalls(): boolean;
  /** Abre los ajustes de "Instalar apps desconocidas" para Malet. */
  openUnknownSourcesSettings(): void;
  /** Lanza el instalador del sistema usando un FileProvider. */
  installApk(uri: string): void;
  /** SHA-256 en streaming (hex minúsculas) del archivo indicado. */
  sha256(uri: string): string;
  /** Igual que `sha256` pero ejecutado fuera del hilo de JS. */
  sha256Async?: (uri: string) => Promise<string>;
}

const MaletUpdater =
  requireOptionalNativeModule<MaletUpdaterNativeModule>('MaletUpdater');

export default MaletUpdater;
