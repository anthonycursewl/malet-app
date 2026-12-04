import TextMalet from '@/components/TextMalet/TextMalet';
import {
  formatBytes,
  openPlayStore,
} from '@/shared/services/app-update';
import {
  getEffectiveUpdateMode,
  useAppUpdateStore,
} from '@/shared/stores/useAppUpdateStore';
import { spacing } from '@/shared/theme';
import { Feather } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { runUpdateFlow } from './runUpdateFlow';
import UpdateProgress from './UpdateProgress';

function statusLabel(
  status: string,
  latestVersion: string | undefined,
  hasUpdate: boolean,
  ratio: number
): string {
  switch (status) {
    case 'checking':
      return 'Buscando actualizaciones…';
    case 'downloading':
      return `Descargando actualización… ${Math.round(ratio * 100)}%`;
    case 'ready':
      return 'Actualización lista para instalar.';
    case 'installing':
      return 'Abriendo el instalador del sistema…';
    case 'error':
      return 'No se pudo completar la actualización.';
    case 'available':
      return hasUpdate && latestVersion
        ? `Versión ${latestVersion} disponible.`
        : 'Hay una actualización disponible.';
    default:
      return 'Estás al día.';
  }
}

export default function UpdateSettingsCard() {
  const status = useAppUpdateStore((s) => s.status);
  const manifest = useAppUpdateStore((s) => s.manifest);
  const decision = useAppUpdateStore((s) => s.decision);
  const installed = useAppUpdateStore((s) => s.installed);
  const error = useAppUpdateStore((s) => s.error);
  const progress = useAppUpdateStore((s) => s.progress);
  const lastCheckedAt = useAppUpdateStore((s) => s.lastCheckedAt);
  const awaitingInstallPermission = useAppUpdateStore(
    (s) => s.awaitingInstallPermission
  );
  const checkForUpdate = useAppUpdateStore((s) => s.checkForUpdate);

  const mode = getEffectiveUpdateMode(manifest);
  const hasUpdate = decision !== 'none' && manifest?.enabled === true;
  const isPlayStore = mode === 'playstore';
  const busy =
    status === 'checking' || status === 'downloading' || status === 'installing';

  const handleCheck = useCallback(() => {
    void checkForUpdate({ manual: true });
  }, [checkForUpdate]);

  const handleUpdate = useCallback(() => {
    void runUpdateFlow();
  }, []);

  const handleOpenStore = useCallback(() => {
    void openPlayStore(manifest?.playStoreUrl);
  }, [manifest?.playStoreUrl]);

  const primaryLabel = (() => {
    if (status === 'downloading') return 'Descargando…';
    if (status === 'installing') return 'Instalando…';
    if (status === 'ready') return 'Instalar actualización';
    if (status === 'error') return 'Reintentar';
    if (isPlayStore) {
      return hasUpdate ? 'Actualizar en Google Play' : 'Ver en Google Play';
    }
    return 'Descargar e instalar';
  })();

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.iconWrap}>
          <Feather name="download-cloud" size={16} color="#475569" />
        </View>
        <View style={styles.textWrap}>
          <TextMalet style={styles.label}>Versión instalada</TextMalet>
          <TextMalet style={styles.hint}>
            {installed.version}
            {installed.versionCode > 0 ? ` (${installed.versionCode})` : ''} ·{' '}
            {isPlayStore
              ? 'Actualizaciones desde Google Play'
              : mode === 'sideload'
                ? 'Actualizaciones directas (APK)'
                : 'Actualizaciones deshabilitadas'}
          </TextMalet>
        </View>
        {status === 'checking' ? (
          <ActivityIndicator size="small" color="#64748b" />
        ) : (
          <View
            style={[
              styles.badge,
              hasUpdate ? styles.badgeAvailable : styles.badgeIdle,
            ]}
          >
            <TextMalet
              style={[
                styles.badgeText,
                hasUpdate ? styles.badgeTextAvailable : styles.badgeTextIdle,
              ]}
            >
              {hasUpdate ? 'Nueva' : 'Al día'}
            </TextMalet>
          </View>
        )}
      </View>

      <View style={styles.statusBlock}>
        <TextMalet style={styles.statusText}>
          {statusLabel(status, manifest?.latestVersion, hasUpdate, progress.ratio)}
        </TextMalet>
        {!!manifest && hasUpdate && manifest.notes ? (
          <TextMalet style={styles.notes}>{manifest.notes}</TextMalet>
        ) : null}
        {!!manifest && hasUpdate && manifest.sizeBytes ? (
          <TextMalet style={styles.meta}>
            Peso aproximado: {formatBytes(manifest.sizeBytes)}
          </TextMalet>
        ) : null}
        {!manifest?.enabled && status !== 'checking' ? (
          <TextMalet style={styles.meta}>
            El servidor no tiene publicada una actualización para esta build.
          </TextMalet>
        ) : null}
        {awaitingInstallPermission ? (
          <TextMalet style={styles.meta}>
            Activa «Instalar apps desconocidas» para Malet y vuelve a la app;
            reintentaremos la instalación automáticamente.
          </TextMalet>
        ) : null}
        {!!error && status === 'error' ? (
          <TextMalet style={styles.errorText}>{error}</TextMalet>
        ) : null}
        {!lastCheckedAt && status === 'idle' ? (
          <TextMalet style={styles.meta}>
            Pulsa «Buscar actualización» para comprobar ahora.
          </TextMalet>
        ) : null}
      </View>

      {status === 'downloading' ? (
        <UpdateProgress ratio={progress.ratio} />
      ) : null}

      <View style={styles.actions}>
        {hasUpdate || status === 'downloading' || status === 'ready' ? (
          <TouchableOpacity
            style={[styles.primaryButton, busy && styles.buttonDisabled]}
            onPress={handleUpdate}
            disabled={busy}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel={primaryLabel}
            accessibilityState={{ disabled: busy }}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Feather
                name={isPlayStore ? 'external-link' : 'download'}
                size={15}
                color="#ffffff"
              />
            )}
            <TextMalet style={styles.primaryText}>{primaryLabel}</TextMalet>
          </TouchableOpacity>
        ) : isPlayStore ? (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleOpenStore}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Ver en Google Play"
          >
            <Feather name="external-link" size={15} color="#ffffff" />
            <TextMalet style={styles.primaryText}>Ver en Google Play</TextMalet>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={[styles.secondaryButton, busy && styles.buttonDisabled]}
          onPress={handleCheck}
          disabled={busy}
          activeOpacity={0.82}
          accessibilityRole="button"
          accessibilityLabel="Buscar actualización"
          accessibilityState={{ disabled: busy }}
        >
          <Feather name="refresh-cw" size={14} color="#0f172a" />
          <TextMalet style={styles.secondaryText}>Buscar actualización</TextMalet>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  label: {
    fontSize: 15,
    color: '#0f172a',
  },
  hint: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: '#64748b',
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeAvailable: {
    backgroundColor: '#dcfce7',
  },
  badgeIdle: {
    backgroundColor: '#f1f5f9',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgeTextAvailable: {
    color: '#15803d',
  },
  badgeTextIdle: {
    color: '#64748b',
  },
  statusBlock: {
    paddingHorizontal: 14,
    paddingBottom: 4,
    gap: 4,
  },
  statusText: {
    fontSize: 13,
    lineHeight: 18,
    color: '#334155',
  },
  notes: {
    fontSize: 12,
    lineHeight: 17,
    color: '#64748b',
  },
  meta: {
    fontSize: 12,
    lineHeight: 16,
    color: '#94a3b8',
  },
  errorText: {
    fontSize: 12,
    lineHeight: 16,
    color: '#b91c1c',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.small,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: '#0f172a',
  },
  primaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#ffffff',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
});
