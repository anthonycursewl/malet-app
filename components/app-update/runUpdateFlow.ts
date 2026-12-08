import { appAlert } from '@/shared/services/alerts/appAlert';

import i18n from '@/shared/i18n';
import {
  openInstallPermissionSettings,
} from '@/shared/services/app-update';
import {
  useAppUpdateStore,
  type StartUpdateResult,
} from '@/shared/stores/useAppUpdateStore';

/**
 * Flujo común para el modal global y la fila de Ajustes.
 *
 * Descarga + instala (sideload) o abre Google Play (playstore). Si Android 8+
 * exige permiso para instalar apps desconocidas, muestra el Alert y abre los
 * ajustes; al volver, el store reintenta automáticamente.
 */
export async function runUpdateFlow(): Promise<StartUpdateResult> {
  const result = await useAppUpdateStore.getState().startUpdate();

  if (result === 'needs-permission') {
    appAlert.alert(
      i18n.t('updates:flow.permissionTitle'),
      i18n.t('updates:flow.permissionMessage'),
      [
        {
          text: i18n.t('updates:flow.notNow'),
          style: 'cancel',
          onPress: () => {
            useAppUpdateStore.setState({ awaitingInstallPermission: false });
          },
        },
        {
          text: i18n.t('updates:flow.openSettings'),
          onPress: () => {
            try {
              openInstallPermissionSettings();
            } catch {
              useAppUpdateStore.setState({ awaitingInstallPermission: false });
            }
          },
        },
      ],
      { cancelable: false }
    );
    return result;
  }

  if (result === 'failed') {
    const message = useAppUpdateStore.getState().error;
    if (message) {
      appAlert.alert(i18n.t('updates:flow.failedTitle'), message);
    }
  }

  return result;
}
