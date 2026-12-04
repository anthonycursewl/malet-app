import TextMalet from '@/components/TextMalet/TextMalet';
import { formatBytes } from '@/shared/services/app-update';
import { useAppUpdateStore } from '@/shared/stores/useAppUpdateStore';
import { spacing } from '@/shared/theme';
import { Feather } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { runUpdateFlow } from './runUpdateFlow';
import UpdateProgress from './UpdateProgress';

export default function UpdateAvailableModal() {
  const visible = useAppUpdateStore((s) => s.modalVisible);
  const manifest = useAppUpdateStore((s) => s.manifest);
  const decision = useAppUpdateStore((s) => s.decision);
  const status = useAppUpdateStore((s) => s.status);
  const error = useAppUpdateStore((s) => s.error);
  const progress = useAppUpdateStore((s) => s.progress);
  const dismissModal = useAppUpdateStore((s) => s.dismissModal);
  const awaitingInstallPermission = useAppUpdateStore(
    (s) => s.awaitingInstallPermission
  );

  const handlePrimary = useCallback(() => {
    void runUpdateFlow().then((result) => {
      if (result === 'store') dismissModal();
    });
  }, [dismissModal]);

  if (!visible || !manifest || !manifest.enabled || decision === 'none') {
    return null;
  }

  const isForced = decision === 'forced';
  const isPlayStore = manifest.mode === 'playstore';
  const busy =
    status === 'downloading' || status === 'installing' || status === 'checking';

  const primaryLabel = (() => {
    if (status === 'downloading') {
      return `Descargando ${Math.round(progress.ratio * 100)}%`;
    }
    if (status === 'installing') return 'Abriendo instalador…';
    if (status === 'ready') return 'Instalar actualización';
    if (status === 'error') return 'Reintentar';
    return isPlayStore ? 'Actualizar en Google Play' : 'Descargar e instalar';
  })();

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={dismissModal}
    >
      <View style={styles.overlay}>
        <SafeAreaView edges={['bottom']} style={styles.safeArea}>
          <View style={styles.sheet}>
            <View style={styles.handle} />

            <View style={styles.header}>
              <View style={styles.iconWrap}>
                <Feather
                  name={isForced ? 'alert-triangle' : 'download-cloud'}
                  size={24}
                  color="#0f172a"
                />
              </View>
              <View style={styles.headerText}>
                <TextMalet style={styles.title}>
                  {isForced
                    ? 'Actualización requerida'
                    : 'Actualización disponible'}
                </TextMalet>
                <TextMalet style={styles.subtitle}>
                  Malet {manifest.latestVersion}
                  {manifest.latestVersionCode > 0
                    ? ` · build ${manifest.latestVersionCode}`
                    : ''}
                </TextMalet>
              </View>
            </View>

            {isForced ? (
              <TextMalet style={styles.forcedText}>
                Tu versión actual ya no es compatible. Actualiza para seguir
                usando Malet con normalidad.
              </TextMalet>
            ) : null}

            {manifest.notes ? (
              <ScrollView
                style={styles.notesScroll}
                contentContainerStyle={styles.notesContent}
                showsVerticalScrollIndicator={false}
              >
                <TextMalet style={styles.notes}>{manifest.notes}</TextMalet>
              </ScrollView>
            ) : null}

            {manifest.sizeBytes ? (
              <TextMalet style={styles.meta}>
                {isPlayStore
                  ? 'La actualización se gestiona desde Google Play.'
                  : `Descarga directa · ${formatBytes(manifest.sizeBytes)}`}
              </TextMalet>
            ) : null}

            {status === 'downloading' ? (
              <UpdateProgress ratio={progress.ratio} />
            ) : null}

            {status === 'downloading' ? (
              <TextMalet style={styles.meta}>
                No cierres la app mientras se descarga la actualización.
              </TextMalet>
            ) : null}

            {awaitingInstallPermission ? (
              <TextMalet style={styles.meta}>
                Activa «Instalar apps desconocidas» para Malet y vuelve a la
                app; reintentaremos la instalación automáticamente.
              </TextMalet>
            ) : null}

            {!!error && status === 'error' ? (
              <TextMalet style={styles.errorText}>{error}</TextMalet>
            ) : null}

            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.primaryButton, busy && styles.buttonDisabled]}
                onPress={handlePrimary}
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
                    size={16}
                    color="#ffffff"
                  />
                )}
                <TextMalet style={styles.primaryText}>{primaryLabel}</TextMalet>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={dismissModal}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel={
                  isForced ? 'Recordármelo después' : 'Más tarde'
                }
              >
                <TextMalet style={styles.secondaryText}>
                  {isForced ? 'Recordármelo después' : 'Más tarde'}
                </TextMalet>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  safeArea: {
    width: '100%',
  },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.medium,
    paddingTop: spacing.small,
    paddingBottom: spacing.medium,
    maxHeight: '86%',
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
    marginBottom: spacing.medium,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: '#64748b',
  },
  forcedText: {
    marginTop: spacing.medium,
    fontSize: 13,
    lineHeight: 19,
    color: '#7f1d1d',
    backgroundColor: '#fef2f2',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  notesScroll: {
    marginTop: spacing.medium,
    maxHeight: 200,
  },
  notesContent: {
    paddingRight: 2,
  },
  notes: {
    fontSize: 13,
    lineHeight: 20,
    color: '#334155',
  },
  meta: {
    marginTop: spacing.small,
    fontSize: 12,
    lineHeight: 17,
    color: '#94a3b8',
  },
  errorText: {
    marginTop: spacing.small,
    fontSize: 12,
    lineHeight: 17,
    color: '#b91c1c',
  },
  actions: {
    marginTop: spacing.medium,
    gap: spacing.small,
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#0f172a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: spacing.medium,
  },
  primaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#ffffff',
  },
  secondaryButton: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.medium,
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
