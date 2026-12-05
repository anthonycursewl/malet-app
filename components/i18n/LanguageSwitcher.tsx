import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import TextMalet from '@/components/TextMalet/TextMalet';
import { useLanguageStore } from '@/shared/stores/useLanguageStore';
import type { AppLanguage } from '@/shared/i18n/language';

const ABSOLUTE_FILL = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};

interface LanguageSwitcherProps {
  disabled?: boolean;
}

/** Fila de idioma para Ajustes > Preferencias, con modal de dos opciones. */
export default function LanguageSwitcher({
  disabled = false,
}: LanguageSwitcherProps) {
  const { t } = useTranslation('settings');
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const [visible, setVisible] = useState(false);

  const options = useMemo(
    () => [
      { code: 'es' as const, label: t('language.optionEs') },
      { code: 'en' as const, label: t('language.optionEn') },
    ],
    [t]
  );

  const currentLabel =
    language === 'es' ? t('language.optionEs') : t('language.optionEn');

  const handleSelect = (code: AppLanguage) => {
    void setLanguage(code);
    setVisible(false);
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.row, disabled && styles.rowDisabled]}
        onPress={() => setVisible(true)}
        disabled={disabled}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={t('language.label')}
        accessibilityHint={t('language.hint')}
        accessibilityValue={{ text: currentLabel }}
        accessibilityState={{ disabled }}
      >
        <View style={styles.iconWrap}>
          <Feather name="globe" size={16} color="#475569" />
        </View>
        <View style={styles.textWrap}>
          <TextMalet style={styles.label}>{t('language.label')}</TextMalet>
          <TextMalet style={styles.hint}>{t('language.hint')}</TextMalet>
        </View>
        <TextMalet style={styles.value}>{currentLabel}</TextMalet>
        <Feather name="chevron-right" size={17} color="#94a3b8" />
      </TouchableOpacity>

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
            accessibilityLabel={t('language.close')}
          />

          <View
            style={styles.sheet}
            accessibilityViewIsModal
            accessible={false}
          >
            <View style={styles.handle} />

            <TextMalet style={styles.sheetTitle}>
              {t('language.modalTitle')}
            </TextMalet>
            <TextMalet style={styles.sheetDescription}>
              {t('language.modalDescription')}
            </TextMalet>

            <View style={styles.options}>
              {options.map((option) => {
                const selected = option.code === language;

                return (
                  <TouchableOpacity
                    key={option.code}
                    style={[
                      styles.option,
                      selected && styles.optionSelected,
                    ]}
                    onPress={() => handleSelect(option.code)}
                    activeOpacity={0.82}
                    accessibilityRole="radio"
                    accessibilityLabel={
                      selected
                        ? `${option.label}, ${t('language.selected')}`
                        : option.label
                    }
                    accessibilityState={{ checked: selected }}
                  >
                    <TextMalet
                      style={[
                        styles.optionLabel,
                        selected && styles.optionLabelSelected,
                      ]}
                    >
                      {option.label}
                    </TextMalet>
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
              accessibilityLabel={t('language.close')}
            >
              <TextMalet style={styles.closeText}>
                {t('language.close')}
              </TextMalet>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowDisabled: {
    opacity: 0.6,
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
  value: {
    fontSize: 13,
    color: '#475569',
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  backdrop: {
    ...ABSOLUTE_FILL,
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
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  sheetDescription: {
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
    paddingHorizontal: 14,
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
