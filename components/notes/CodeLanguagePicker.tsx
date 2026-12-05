import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { CODE_LANGUAGES } from './codeLanguages';

/** Tokens que el backend/render entienden como "sin lenguaje". */
const PLAIN_TOKENS = new Set(['', 'plaintext', 'text', 'txt', 'plain', 'none']);

interface CodeLanguagePickerProps {
    /** Primer token del fence activo (`ts`, `python`, `''`…). */
    value: string;
    onChange: (language: string) => void;
    disabled?: boolean;
}

/**
 * Chips horizontales para elegir el lenguaje de un bloque de código. El valor
 * vacío representa un fence sin lenguaje ("Texto plano"), que es lo que se
 * guarda también para `plaintext`.
 */
export default function CodeLanguagePicker({
    value,
    onChange,
    disabled = false,
}: CodeLanguagePickerProps) {
    const { t } = useTranslation('notes');
    const token = value.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
    const plainSelected = PLAIN_TOKENS.has(token);

    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.row}
        >
            <TouchableOpacity
                style={[styles.chip, plainSelected && styles.chipSelected]}
                onPress={() => onChange('')}
                disabled={disabled}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ selected: plainSelected }}
                accessibilityLabel={t('code.plainAccessibility')}
            >
                <TextMalet
                    style={[
                        styles.chipText,
                        plainSelected && styles.chipTextSelected,
                    ]}
                >
                    {t('labels.plainText')}
                </TextMalet>
            </TouchableOpacity>

            {CODE_LANGUAGES.filter(
                (language) => language.value !== 'plaintext'
            ).map((language) => {
                const selected =
                    token === language.value ||
                    language.aliases.includes(token);

                return (
                    <TouchableOpacity
                        key={language.value}
                        style={[styles.chip, selected && styles.chipSelected]}
                        onPress={() => onChange(language.value)}
                        disabled={disabled}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={t('code.languageAccessibility', {
                            language: language.label,
                        })}
                    >
                        <TextMalet
                            style={[
                                styles.chipText,
                                selected && styles.chipTextSelected,
                            ]}
                        >
                            {language.label}
                        </TextMalet>
                    </TouchableOpacity>
                );
            })}

            <View style={styles.spacer} />
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingRight: 8,
    },
    chip: {
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 11,
        backgroundColor: '#f4f4f3',
        borderWidth: 1,
        borderColor: '#e9e9e7',
    },
    chipSelected: {
        backgroundColor: '#111111',
        borderColor: '#111111',
    },
    chipText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#5f5e5b',
    },
    chipTextSelected: {
        color: '#ffffff',
    },
    spacer: {
        width: 2,
    },
});
