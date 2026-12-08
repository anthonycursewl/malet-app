import { create } from 'zustand';

export type AppAlertButtonStyle = 'default' | 'cancel' | 'destructive';

export interface AppAlertButton {
  text?: string;
  style?: AppAlertButtonStyle;
  onPress?: () => void | Promise<void>;
}

export interface AppAlertOptions {
  cancelable?: boolean;
  onDismiss?: () => void;
}

export interface AppAlertConfig {
  id: number;
  title: string;
  message?: string;
  buttons: AppAlertButton[];
  cancelable: boolean;
  onDismiss?: () => void;
}

interface AppAlertStore {
  current: AppAlertConfig | null;
  show: (config: Omit<AppAlertConfig, 'id'>) => void;
  dismiss: () => void;
}

let counter = 0;

export const useAppAlertStore = create<AppAlertStore>((set) => ({
  current: null,
  show: (config) => {
    set({
      current: {
        ...config,
        id: ++counter,
      },
    });
  },
  dismiss: () => set({ current: null }),
}));
