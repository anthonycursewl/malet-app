import ModalOptions from "@/components/shared/ModalOptions";
import TextMalet from "@/components/TextMalet/TextMalet";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TouchableOpacity, View } from 'react-native';
import { styles } from './styles';
import {
    addMonths,
    getMonthLabel,
    getMonthNames,
    isFutureMonth,
    isSameMonth,
} from './utils';

interface MonthNavigatorProps {
    /** Primer día del mes seleccionado (hora local). */
    month: Date;
    /** Mes actual (primer día), usado como límite superior. */
    maxMonth: Date;
    onChangeMonth: (month: Date) => void;
    onSelectCurrentMonth: () => void;
}

const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

export const MonthNavigator = ({
    month,
    maxMonth,
    onChangeMonth,
    onSelectCurrentMonth,
}: MonthNavigatorProps) => {
    const { t, i18n } = useTranslation('wallet');
    const [pickerVisible, setPickerVisible] = useState(false);
    const [pickerYear, setPickerYear] = useState(month.getFullYear());

    const monthLabel = useMemo(() => getMonthLabel(month), [month, i18n.language]);
    const monthNames = useMemo(() => getMonthNames(), [i18n.language]);
    const selectedYear = month.getFullYear();
    const selectedMonthIndex = month.getMonth();
    const maxYear = maxMonth.getFullYear();
    const maxMonthIndex = maxMonth.getMonth();

    const isCurrentMonth = useMemo(
        () => isSameMonth(month, maxMonth),
        [month, maxMonth],
    );

    const canGoNext = useMemo(
        () => !isFutureMonth(addMonths(month, 1), maxMonth),
        [month, maxMonth],
    );

    const goToPreviousMonth = useCallback(() => {
        onChangeMonth(addMonths(month, -1));
    }, [month, onChangeMonth]);

    const goToNextMonth = useCallback(() => {
        if (!canGoNext) return;
        onChangeMonth(addMonths(month, 1));
    }, [canGoNext, month, onChangeMonth]);

    const openPicker = useCallback(() => {
        setPickerYear(month.getFullYear());
        setPickerVisible(true);
    }, [month]);

    const closePicker = useCallback(() => setPickerVisible(false), []);

    const goToPreviousYear = useCallback(() => {
        setPickerYear(year => year - 1);
    }, []);

    const canGoNextYear = pickerYear < maxYear;

    const goToNextYear = useCallback(() => {
        setPickerYear(year => (year < maxYear ? year + 1 : year));
    }, [maxYear]);

    const selectMonth = useCallback((monthIndex: number) => {
        const candidate = new Date(pickerYear, monthIndex, 1);
        if (isFutureMonth(candidate, maxMonth)) return;
        setPickerVisible(false);
        onChangeMonth(candidate);
    }, [pickerYear, maxMonth, onChangeMonth]);

    const handleSelectCurrentMonth = useCallback(() => {
        if (isCurrentMonth) return;
        onSelectCurrentMonth();
    }, [isCurrentMonth, onSelectCurrentMonth]);

    return (
        <>
            <View style={styles.container}>
                <TouchableOpacity
                    onPress={goToPreviousMonth}
                    style={styles.arrowButton}
                    hitSlop={HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel={t('transactions.month.previous')}
                >
                    <ChevronLeft size={20} color="rgba(0,0,0,0.6)" />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={openPicker}
                    style={styles.labelButton}
                    accessibilityRole="button"
                    accessibilityLabel={t('transactions.month.selected', { month: monthLabel })}
                >
                    <TextMalet style={styles.label}>{monthLabel}</TextMalet>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={goToNextMonth}
                    disabled={!canGoNext}
                    style={[styles.arrowButton, !canGoNext && styles.arrowDisabled]}
                    hitSlop={HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel={t('transactions.month.next')}
                    accessibilityState={{ disabled: !canGoNext }}
                >
                    <ChevronRight
                        size={20}
                        color={canGoNext ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.3)'}
                    />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={handleSelectCurrentMonth}
                    disabled={isCurrentMonth}
                    style={[styles.todayButton, isCurrentMonth && styles.todayButtonDisabled]}
                    hitSlop={HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel={t('transactions.month.goCurrent')}
                    accessibilityState={{ disabled: isCurrentMonth }}
                >
                    <TextMalet style={styles.todayText}>{t('transactions.month.today')}</TextMalet>
                </TouchableOpacity>
            </View>

            <ModalOptions
                visible={pickerVisible}
                onClose={closePicker}
                heightRatio={0.58}
            >
                <View style={styles.pickerContainer}>
                    <View style={styles.pickerHeader}>
                        <TextMalet style={styles.pickerTitle}>{t('transactions.month.pickerTitle')}</TextMalet>
                        <TouchableOpacity
                            onPress={closePicker}
                            style={styles.closeButton}
                            accessibilityRole="button"
                            accessibilityLabel={t('transactions.month.closePicker')}
                        >
                            <X size={18} color="rgba(0,0,0,0.5)" />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.yearRow}>
                        <TouchableOpacity
                            onPress={goToPreviousYear}
                            style={styles.arrowButton}
                            hitSlop={HIT_SLOP}
                            accessibilityRole="button"
                            accessibilityLabel={t('transactions.month.previousYear')}
                        >
                            <ChevronLeft size={20} color="rgba(0,0,0,0.6)" />
                        </TouchableOpacity>

                        <TextMalet style={styles.yearLabel}>{pickerYear}</TextMalet>

                        <TouchableOpacity
                            onPress={goToNextYear}
                            disabled={!canGoNextYear}
                            style={[styles.arrowButton, !canGoNextYear && styles.arrowDisabled]}
                            hitSlop={HIT_SLOP}
                            accessibilityRole="button"
                            accessibilityLabel={t('transactions.month.nextYear')}
                            accessibilityState={{ disabled: !canGoNextYear }}
                        >
                            <ChevronRight
                                size={20}
                                color={canGoNextYear ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.3)'}
                            />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.monthGrid}>
                        {monthNames.map((name, index) => {
                            const isSelected = pickerYear === selectedYear && index === selectedMonthIndex;
                            const isDisabled = pickerYear > maxYear || (pickerYear === maxYear && index > maxMonthIndex);

                            return (
                                <TouchableOpacity
                                    key={`${name}-${index}`}
                                    onPress={() => selectMonth(index)}
                                    disabled={isDisabled}
                                    style={[
                                        styles.monthCell,
                                        isSelected && styles.monthCellSelected,
                                        isDisabled && styles.monthCellDisabled,
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityLabel={t('transactions.month.option', { month: name, year: pickerYear })}
                                    accessibilityState={{ disabled: isDisabled, selected: isSelected }}
                                >
                                    <TextMalet
                                        style={[
                                            styles.monthText,
                                            !isDisabled && styles.monthTextActive,
                                            isSelected && styles.monthTextSelected,
                                        ]}
                                    >
                                        {name}
                                    </TextMalet>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
            </ModalOptions>
        </>
    );
};
