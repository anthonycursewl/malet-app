import { InputField } from '@/components/AddWallet/InputField';
import TextMalet from '@/components/TextMalet/TextMalet';
import {
  SUBSCRIPTION_CATEGORIES,
  categoryLabelKey,
  type SubscriptionCategory,
} from '@/shared/entities/Subscription';
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, TouchableOpacity, View } from 'react-native';

interface CategorySelectProps {
  label: string;
  value: SubscriptionCategory;
  onChange: (value: SubscriptionCategory) => void;
  disabled?: boolean;
}

/**
 * Selector cerrado de categorías: muestra la opción actual y abre una hoja con
 * las categorías que acepta el backend.
 */
export default function CategorySelect({
  label,
  value,
  onChange,
  disabled = false,
}: CategorySelectProps) {
  const { t } = useTranslation('subscriptions');
  const [visible, setVisible] = useState(false);

  const open = useCallback(() => {
    if (!disabled) setVisible(true);
  }, [disabled]);

  const select = useCallback(
    (category: SubscriptionCategory) => {
      onChange(category);
      setVisible(false);
    },
    [onChange]
  );

  return (
    <>
      <InputField
        label={label}
        placeholder={label}
        value={t(categoryLabelKey(value))}
        onPress={open}
        editable={false}
        rightIcon={
          <Feather name="chevron-down" size={16} color="#52525b" />
        }
        onRightIconPress={open}
      />

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.overlay}>
          <TouchableOpacity
            style={styles.backdrop}
            activeOpacity={1}
            onPress={() => setVisible(false)}
            accessibilityRole="button"
            accessibilityLabel={t('common:actions.close')}
          />

          <View
            style={styles.sheet}
            accessibilityViewIsModal
            accessible={false}
          >
            <View style={styles.handle} />

            <TextMalet style={styles.title}>
              {t('form.category.pickerTitle')}
            </TextMalet>
            <TextMalet style={styles.description}>
              {t('form.category.pickerDescription')}
            </TextMalet>

            <View style={styles.options}>
              {SUBSCRIPTION_CATEGORIES.map((option) => {
                const selected = option.value === value;

                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.option,
                      selected && styles.optionSelected,
                    ]}
                    onPress={() => select(option.value)}
                    activeOpacity={0.82}
                    accessibilityRole="radio"
                    accessibilityLabel={
                      selected
                        ? `${t(categoryLabelKey(option.value))}, ${t(
                            'form.category.selected'
                          )}`
                        : t(categoryLabelKey(option.value))
                    }
                    accessibilityState={{ checked: selected }}
                  >
                    <View style={styles.optionLeft}>
                      <View
                        style={[
                          styles.optionIcon,
                          selected && styles.optionIconSelected,
                        ]}
                      >
                        <Feather
                          name={
                            option.icon as React.ComponentProps<
                              typeof Feather
                            >['name']
                          }
                          size={15}
                          color={selected ? '#ffffff' : '#52525b'}
                        />
                      </View>
                      <TextMalet
                        style={[
                          styles.optionLabel,
                          selected && styles.optionLabelSelected,
                        ]}
                      >
                        {t(categoryLabelKey(option.value))}
                      </TextMalet>
                    </View>

                    {selected ? (
                      <View style={styles.checkWrap}>
                        <Feather name="check" size={16} color="#ffffff" />
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setVisible(false)}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel={t('common:actions.close')}
            >
              <TextMalet style={styles.closeText}>
                {t('common:actions.close')}
              </TextMalet>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
    marginBottom: 18,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  description: {
    marginTop: 4,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#64748b',
  },
  options: {
    marginTop: 16,
    gap: 8,
  },
  option: {
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#ffffff',
  },
  optionSelected: {
    borderColor: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconSelected: {
    backgroundColor: '#0f172a',
  },
  optionLabel: {
    fontSize: 15,
    color: '#334155',
  },
  optionLabelSelected: {
    color: '#0f172a',
    fontWeight: '600',
  },
  checkWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButton: {
    minHeight: 46,
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
});
