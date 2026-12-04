import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: '#ffffff',
        borderWidth: 0.5,
        borderColor: '#e0e0e8',
        borderRadius: 12,
        paddingHorizontal: 12,
        minHeight: 44,
    },
    input: {
        flex: 1,
        paddingVertical: 10,
        fontSize: 14,
        fontFamily: 'Onest',
        color: '#111827',
    },
    clearButton: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#f3f4f6',
        alignItems: 'center',
        justifyContent: 'center',
    },
});
