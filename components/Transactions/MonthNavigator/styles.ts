import { StyleSheet } from 'react-native';

const textPrimary = 'rgba(0,0,0,0.87)';
const textSecondary = 'rgba(0,0,0,0.6)';
const textTertiary = 'rgba(0,0,0,0.38)';
const borderLight = '#e8e8ec';

export const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: 16,
        marginBottom: 10,
    },
    arrowButton: {
        width: 34,
        height: 34,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    arrowDisabled: {
        opacity: 0.3,
    },
    labelButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 7,
        paddingHorizontal: 10,
        borderRadius: 10,
    },
    label: {
        fontSize: 15,
        fontWeight: '600',
        color: textPrimary,
        letterSpacing: -0.2,
    },
    todayButton: {
        minWidth: 52,
        height: 30,
        paddingHorizontal: 10,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: borderLight,
        justifyContent: 'center',
        alignItems: 'center',
    },
    todayButtonDisabled: {
        opacity: 0.35,
    },
    todayText: {
        fontSize: 12,
        fontWeight: '600',
        color: textSecondary,
    },
    pickerContainer: {
        flex: 1,
        paddingTop: 4,
        paddingBottom: 8,
    },
    pickerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    pickerTitle: {
        fontSize: 20,
        fontWeight: '600',
        color: textPrimary,
        letterSpacing: -0.3,
    },
    closeButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    yearRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        marginBottom: 16,
    },
    yearLabel: {
        minWidth: 72,
        textAlign: 'center',
        fontSize: 16,
        fontWeight: '600',
        color: textPrimary,
    },
    monthGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        rowGap: 10,
    },
    monthCell: {
        width: '31%',
        paddingVertical: 14,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: borderLight,
        backgroundColor: '#fff',
        justifyContent: 'center',
        alignItems: 'center',
    },
    monthCellDisabled: {
        opacity: 0.3,
    },
    monthCellSelected: {
        backgroundColor: '#000',
        borderColor: '#000',
    },
    monthText: {
        fontSize: 14,
        fontWeight: '500',
        color: textTertiary,
    },
    monthTextActive: {
        color: textPrimary,
    },
    monthTextSelected: {
        color: '#fff',
        fontWeight: '600',
    },
});
