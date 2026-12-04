import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        paddingHorizontal: 32,
        marginTop: 48,
    },
    iconWrapper: {
        width: 68,
        height: 68,
        borderRadius: 34,
        backgroundColor: '#fef2f2',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 18,
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: '#111827',
        marginBottom: 6,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 14,
        color: '#6b7280',
        textAlign: 'center',
        lineHeight: 20,
    },
    action: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        marginTop: 18,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 0.5,
        borderColor: '#d0d0d8',
        backgroundColor: '#ffffff',
    },
    actionText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#111827',
    },
});
