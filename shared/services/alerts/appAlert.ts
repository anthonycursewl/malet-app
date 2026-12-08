import i18n from '@/shared/i18n';
import {
  useAppAlertStore,
  type AppAlertButton,
  type AppAlertOptions,
} from '@/shared/stores/useAppAlertStore';
import { useToastStore, type ToastType } from '@/shared/stores/useToastStore';

export interface AppConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
  onSuccess?: () => void;
  loadingText?: string;
  successText?: string;
  errorText?: string;
}

function defaultAcceptLabel() {
  return i18n.t('common:actions.accept');
}

function defaultCancelLabel() {
  return i18n.t('common:actions.cancel');
}

function defaultErrorLabel() {
  return i18n.t('common:actions.error');
}

function normalizeButtons(buttons?: AppAlertButton[]): AppAlertButton[] {
  if (!buttons || buttons.length === 0) {
    return [{ text: defaultAcceptLabel(), style: 'default' }];
  }
  return buttons;
}

function toastLoading(message: string) {
  return useToastStore.getState().add({
    type: 'loading',
    message,
    duration: 0,
  });
}

function toastResolve(
  id: string,
  type: ToastType,
  message: string,
  duration = 3000
) {
  useToastStore.getState().update(id, { type, message, duration });
}

export const appAlert = {
  /**
   * Compatible con `Alert.alert`: mismos argumentos, pero dibujado con la
   * alerta central de la app. Los botones sin `style: 'cancel'` se colocan a
   * la izquierda; el botón cancelar queda a la derecha.
   */
  alert(
    title: string,
    message?: string,
    buttons?: AppAlertButton[],
    options?: AppAlertOptions
  ) {
    useAppAlertStore.getState().show({
      title,
      message,
      buttons: normalizeButtons(buttons),
      cancelable: options?.cancelable ?? false,
      onDismiss: options?.onDismiss,
    });
  },

  /** Confirmación con acción asíncrona y toasts de carga/éxito/error. */
  confirm({
    title,
    message,
    confirmText,
    cancelText,
    destructive = false,
    onConfirm,
    onCancel,
    onSuccess,
    loadingText,
    successText,
    errorText,
  }: AppConfirmOptions) {
    const run = async () => {
      if (!loadingText) {
        try {
          await onConfirm();
          if (successText) {
            useToastStore.getState().add({ type: 'success', message: successText });
          }
          onSuccess?.();
        } catch (error) {
          console.error('AppAlert action failed', error);
          useToastStore.getState().add({
            type: 'error',
            message: errorText ?? defaultErrorLabel(),
          });
        }
        return;
      }

      const toastId = toastLoading(loadingText);
      try {
        await onConfirm();
        toastResolve(toastId, 'success', successText ?? loadingText, 3000);
        onSuccess?.();
      } catch (error) {
        console.error('AppAlert action failed', error);
        toastResolve(toastId, 'error', errorText ?? defaultErrorLabel(), 4000);
      }
    };

    appAlert.alert(
      title,
      message,
      [
        {
          text: confirmText ?? defaultAcceptLabel(),
          style: destructive ? 'destructive' : 'default',
          onPress: () => {
            void run();
          },
        },
        {
          text: cancelText ?? defaultCancelLabel(),
          style: 'cancel',
          onPress: onCancel,
        },
      ],
      { cancelable: false }
    );
  },

  dismiss() {
    useAppAlertStore.getState().dismiss();
  },

  /** Atajos para el toast global de la app. */
  toast: {
    show(type: ToastType, message: string, duration?: number) {
      return useToastStore.getState().add({ type, message, duration });
    },
    loading(message: string) {
      return toastLoading(message);
    },
    update(
      id: string,
      patch: {
        type?: ToastType;
        message?: string;
        duration?: number;
      }
    ) {
      useToastStore.getState().update(id, patch);
    },
    success(message: string, duration = 3000) {
      return useToastStore.getState().add({ type: 'success', message, duration });
    },
    error(message: string, duration = 4000) {
      return useToastStore.getState().add({ type: 'error', message, duration });
    },
    info(message: string, duration = 3000) {
      return useToastStore.getState().add({ type: 'info', message, duration });
    },
    dismiss(id: string) {
      useToastStore.getState().remove(id);
    },
    clear() {
      useToastStore.getState().clear();
    },
  },
};
