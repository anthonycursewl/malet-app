import { InputField } from '@/components/AddWallet/InputField';
import ModalOptions from '@/components/shared/ModalOptions';
import TextMalet from '@/components/TextMalet/TextMalet';
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

export interface CurrencyOption {
  name: string;
  label: string;
  img?: string;
}

interface CurrencySelectProps {
  label: string;
  value: string;
  options: CurrencyOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** Selector de moneda con banderas/iconos dentro del modal compartido. */
export default function CurrencySelect({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: CurrencySelectProps) {
  const [visible, setVisible] = useState(false);

  const selected = useMemo(
    () => options.find((option) => option.name === value) ?? null,
    [options, value]
  );

  const open = useCallback(() => {
    if (!disabled) setVisible(true);
  }, [disabled]);

  const select = useCallback(
    (currency: CurrencyOption) => {
      onChange(currency.name);
      setVisible(false);
    },
    [onChange]
  );

  return (
    <>
      <InputField
        label={label}
        placeholder={label}
        value={selected?.label ?? value}
        onPress={open}
        editable={false}
        icon={
          selected?.img ? (
            <Image source={{ uri: selected.img }} style={styles.selectedIcon} />
          ) : undefined
        }
        rightIcon={<Feather name="chevron-down" size={16} color="#52525b" />}
        onRightIconPress={open}
      />

      <ModalOptions
        visible={visible}
        onClose={() => setVisible(false)}
        heightRatio={0.7}
      >
        <TextMalet style={styles.title}>{label}</TextMalet>
        <FlatList
          data={options}
          keyExtractor={(item) => item.name}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isSelected = item.name === value;
            return (
              <TouchableOpacity
                style={[
                  styles.option,
                  isSelected && styles.optionSelected,
                ]}
                onPress={() => select(item)}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={item.label}
              >
                {item.img ? (
                  <Image source={{ uri: item.img }} style={styles.icon} />
                ) : (
                  <View style={styles.iconFallback}>
                    <TextMalet style={styles.iconFallbackText}>
                      {item.name.slice(0, 1).toUpperCase()}
                    </TextMalet>
                  </View>
                )}
                <TextMalet
                  style={[
                    styles.optionLabel,
                    isSelected && styles.optionLabelSelected,
                  ]}
                  numberOfLines={1}
                >
                  {item.label}
                </TextMalet>
                {isSelected ? (
                  <View style={styles.checkWrap}>
                    <Feather name="check" size={15} color="#ffffff" />
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          }}
        />
      </ModalOptions>
    </>
  );
}

const styles = StyleSheet.create({
  selectedIcon: {
    width: 20,
    height: 20,
    borderRadius: 999,
  },
  title: {
    marginBottom: 14,
    paddingTop: 4,
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  listContent: {
    gap: 9,
    paddingBottom: 12,
  },
  option: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 14,
    backgroundColor: '#ffffff',
  },
  optionSelected: {
    borderColor: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  icon: {
    width: 30,
    height: 30,
    borderRadius: 999,
  },
  iconFallback: {
    width: 30,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f4f4f5',
  },
  iconFallbackText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#52525b',
  },
  optionLabel: {
    flex: 1,
    fontSize: 14.5,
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
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
  },
});
