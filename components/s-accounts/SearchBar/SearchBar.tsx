import React, { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, TextInput, TouchableOpacity, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { styles } from './SearchBar.styles';

interface SearchBarProps {
    value: string;
    onChangeText: (value: string) => void;
    onClear: () => void;
    searching?: boolean;
}

/**
 * Barra de búsqueda del listado de S-Accounts. El debounce vive en
 * `useSAccounts`; este componente solo controla el texto visible.
 */
export const SearchBar = memo(function SearchBar({
    value,
    onChangeText,
    onClear,
    searching = false,
}: SearchBarProps) {
    const { t } = useTranslation('sharedAccounts');

    return (
        <View style={styles.container}>
            <Search size={16} color="#6b7280" />
            <TextInput
                style={styles.input}
                value={value}
                onChangeText={onChangeText}
                placeholder={t('search.placeholder')}
                placeholderTextColor="#9ca3af"
                accessibilityLabel={t('search.accessibilityLabel')}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                returnKeyType="search"
                selectionColor="#1a1a2e"
            />
            {searching ? (
                <ActivityIndicator size="small" color="#4a4a6a" />
            ) : value.length > 0 ? (
                <TouchableOpacity
                    onPress={onClear}
                    style={styles.clearButton}
                    accessibilityLabel={t('search.clear')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <X size={15} color="#6b7280" />
                </TouchableOpacity>
            ) : null}
        </View>
    );
});
