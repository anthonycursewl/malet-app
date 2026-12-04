import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
    container: {
        marginTop: 18,
        paddingTop: 16,
        borderTopWidth: 0.5,
        borderTopColor: '#e0e0e8',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    headerIcon: {
        width: 32,
        height: 32,
        borderRadius: 9,
        backgroundColor: '#f3f4f6',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerText: {
        flex: 1,
    },
    title: {
        fontSize: 15,
        fontWeight: '700',
        color: '#111827',
    },
    subtitle: {
        fontSize: 12,
        color: '#6b7280',
        marginTop: 2,
    },
    countBadge: {
        minWidth: 24,
        height: 24,
        borderRadius: 12,
        paddingHorizontal: 7,
        backgroundColor: '#1a1a2e',
        alignItems: 'center',
        justifyContent: 'center',
    },
    countText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#ffffff',
    },
    body: {
        marginTop: 12,
        gap: 10,
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 12,
    },
    statusText: {
        fontSize: 13,
        color: '#6b7280',
    },
    errorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        backgroundColor: '#fef2f2',
        borderRadius: 10,
        padding: 10,
    },
    errorText: {
        flex: 1,
        fontSize: 12,
        color: '#b91c1c',
    },
    retryButton: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        backgroundColor: '#ffffff',
    },
    retryText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#111827',
    },
    emptyText: {
        fontSize: 13,
        color: '#6b7280',
        paddingVertical: 10,
    },
    card: {
        backgroundColor: '#ffffff',
        borderRadius: 12,
        borderWidth: 0.5,
        borderColor: '#e8e8ec',
        padding: 12,
    },
    cardInfo: {
        gap: 2,
    },
    cardTitle: {
        fontSize: 15,
        fontWeight: '600',
        color: '#111827',
    },
    cardSubtitle: {
        fontSize: 12,
        color: '#6b7280',
    },
    cardMeta: {
        fontSize: 11,
        color: '#9ca3af',
        marginTop: 2,
    },
    actions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 10,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 0.5,
        borderColor: '#d0d0d8',
        backgroundColor: '#ffffff',
        minHeight: 36,
    },
    deleteButton: {
        borderColor: '#fecaca',
        backgroundColor: '#fef2f2',
    },
    actionDisabled: {
        opacity: 0.55,
    },
    restoreText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#111827',
    },
    deleteText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#b91c1c',
    },
    loadMoreButton: {
        alignSelf: 'center',
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: 10,
        borderWidth: 0.5,
        borderColor: '#d0d0d8',
        backgroundColor: '#ffffff',
        marginTop: 2,
    },
    loadMoreText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#111827',
    },
});
