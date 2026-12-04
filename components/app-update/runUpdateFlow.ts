import { Alert } from 'react-native';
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
    Alert.alert(
      'Permiso para instalar apps',
      'Para actualizar Malet desde fuera de Google Play, activa «Instalar apps desconocidas» para Malet y vuelve a la app.',
      [
        {
          text: 'Ahora no',
          style: 'cancel',
          onPress: () => {
            useAppUpdateStore.setState({ awaitingInstallPermission: false });
          },
        },
        {
          text: 'Abrir ajustes',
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
      Alert.alert('No se pudo actualizar', message);
    }
  }

  return result;
}
