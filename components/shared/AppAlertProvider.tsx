import TextMalet from '@/components/TextMalet/TextMalet';
import {
  useAppAlertStore,
  type AppAlertButton,
} from '@/shared/stores/useAppAlertStore';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Modal,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <TextMalet key={index} style={styles.richStrong}>
              {part.slice(2, -2)}
            </TextMalet>
          );
        }
        if (part.startsWith('*') && part.endsWith('*')) {
          return (
            <TextMalet key={index} style={styles.richEmphasis}>
              {part.slice(1, -1)}
            </TextMalet>
          );
        }
        return <TextMalet key={index}>{part}</TextMalet>;
      })}
    </>
  );
}

function ActionButton({
  button,
  onPress,
}: {
  button: AppAlertButton;
  onPress: (button: AppAlertButton) => void;
}) {
  const destructive = button.style === 'destructive';
  const cancel = button.style === 'cancel';

  return (
    <TouchableOpacity
      style={styles.action}
      onPress={() => onPress(button)}
      activeOpacity={0.65}
      accessibilityRole="button"
    >
      <TextMalet
        style={[
          styles.actionText,
          destructive && styles.actionDestructive,
          cancel && styles.actionCancel,
        ]}
      >
        {button.text}
      </TextMalet>
    </TouchableOpacity>
  );
}

export default function AppAlertProvider() {
  const current = useAppAlertStore((state) => state.current);
  const dismiss = useAppAlertStore((state) => state.dismiss);
  const [opacity] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(0.92));
  const alertId = current?.id;

  useEffect(() => {
    if (!alertId) return;
    opacity.setValue(0);
    scale.setValue(0.92);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        bounciness: 3,
        speed: 18,
      }),
    ]).start();
  }, [alertId, opacity, scale]);

  if (!current) return null;

  const cancelButton = current.buttons.find(
    (button) => button.style === 'cancel'
  );
  const primaryButtons = current.buttons.filter(
    (button) => button.style !== 'cancel'
  );
  const buttons = cancelButton
    ? [...primaryButtons, cancelButton]
    : primaryButtons;

  const handleButton = (button: AppAlertButton) => {
    dismiss();
    try {
      const result = button.onPress?.();
      if (result instanceof Promise) {
        result.catch((error) => {
          console.error('AppAlert button failed', error);
        });
      }
    } catch (error) {
      console.error('AppAlert button failed', error);
    }
  };

  const handleDismiss = () => {
    if (!current.cancelable) return;
    current.onDismiss?.();
    dismiss();
  };

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={handleDismiss}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={handleDismiss}
          accessibilityRole="button"
          accessibilityLabel="Cerrar alerta"
        />

        <Animated.View
          style={[styles.card, { opacity, transform: [{ scale }] }]}
          accessibilityViewIsModal
          accessible={false}
        >
          <View style={styles.body}>
            <TextMalet style={styles.title}>{current.title}</TextMalet>
            {current.message ? (
              <TextMalet style={styles.message}>
                <RichText text={current.message} />
              </TextMalet>
            ) : null}
          </View>

          <View style={styles.actions}>
            {buttons.map((button, index) => (
              <React.Fragment key={`${button.text}-${index}`}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <ActionButton button={button} onPress={handleButton} />
              </React.Fragment>
            ))}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    backgroundColor: 'rgba(15, 23, 42, 0.38)',
  },
  card: {
    width: '100%',
    maxWidth: 340,
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 36,
    elevation: 14,
  },
  body: {
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 22,
    gap: 8,
  },
  title: {
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '700',
    letterSpacing: -0.25,
    color: '#0f172a',
    textAlign: 'center',
  },
  message: {
    fontSize: 13.5,
    lineHeight: 19,
    color: '#64748b',
    textAlign: 'center',
  },
  richStrong: {
    fontWeight: '700',
    color: '#0f172a',
  },
  richEmphasis: {
    fontWeight: '600',
    color: '#334155',
  },
  actions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#eef0f3',
  },
  action: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  actionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
    textAlign: 'center',
  },
  actionDestructive: {
    color: '#dc2626',
  },
  actionCancel: {
    color: '#64748b',
  },
  divider: {
    width: 1,
    backgroundColor: '#eef0f3',
  },
});
