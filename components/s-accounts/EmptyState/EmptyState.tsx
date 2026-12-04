import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { SearchX, Users } from 'lucide-react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { styles } from './EmptyState.styles';

interface EmptyStateProps {
    /** Término de búsqueda aplicado; cambia el estado vacío. */
    search?: string;
    onClearSearch?: () => void;
}

export const EmptyState = ({ search, onClearSearch }: EmptyStateProps) => {
    const term = (search ?? '').trim();
    const hasSearch = term.length > 0;

    return (
        <View style={styles.container}>
            <View style={styles.iconWrapper}>
                {hasSearch ? (
                    <SearchX size={36} color="#9ca3af" />
                ) : (
                    <Users size={36} color="#9ca3af" />
                )}
            </View>
            <TextMalet style={styles.title}>
                {hasSearch ? 'Sin resultados' : 'No hay S-Accounts'}
            </TextMalet>
            <TextMalet style={styles.subtitle}>
                {hasSearch
                    ? `No encontramos cuentas para “${term}”. Prueba con otro nombre, identificación o correo.`
                    : 'Comienza vinculando y organizando cuentas compartidas.'}
            </TextMalet>
            {hasSearch && onClearSearch && (
                <TouchableOpacity style={styles.action} onPress={onClearSearch}>
                    <TextMalet style={styles.actionText}>Limpiar búsqueda</TextMalet>
                </TouchableOpacity>
            )}
        </View>
    );
};
