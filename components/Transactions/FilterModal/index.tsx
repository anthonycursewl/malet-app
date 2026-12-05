import Button from "@/components/Button/Button";
import ModalOptions from "@/components/shared/ModalOptions";
import TextMalet from "@/components/TextMalet/TextMalet";
import { ArrowDownRight, ArrowUpRight, Clock, RotateCcw, Trash2 } from "lucide-react-native";
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, TouchableOpacity, View } from 'react-native';
import { styles } from './styles';

interface FilterModalProps {
    visible: boolean;
    onClose: () => void;
    filterTypes: string[];
    toggleFilterType: (type: string) => void;
    clearFilters: () => void;
    applyFilters: () => void;
    filterDeleted: boolean;
    setFilterDeleted: (filterDeleted: boolean) => void;
}

export const FilterModal = ({
    visible,
    onClose,
    filterTypes,
    toggleFilterType,
    filterDeleted,
    setFilterDeleted,
    clearFilters,
    applyFilters
}: FilterModalProps) => {
    const { t } = useTranslation('wallet');
    const pendingHasFilters = filterTypes.length > 0 || filterDeleted;

    const isExpenseActive = filterTypes.includes('expense');
    const isSavingActive = filterTypes.includes('saving');
    const isPendingActive = filterTypes.includes('pending_payment');

    return (
        <ModalOptions
            visible={visible}
            onClose={onClose}
        >
            <View style={styles.container}>
                <View style={styles.header}>
                    <TextMalet style={styles.title}>{t('transactions.filters.title')}</TextMalet>
                    {pendingHasFilters && (
                        <TouchableOpacity onPress={clearFilters} style={styles.clearButton}>
                            <RotateCcw size={14} color="rgba(0,0,0,0.38)" />
                            <TextMalet style={styles.clearText}>{t('transactions.filters.clear')}</TextMalet>
                        </TouchableOpacity>
                    )}
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>
                    <View style={styles.section}>
                        <TextMalet style={styles.sectionTitle}>{t('transactions.filters.type')}</TextMalet>
                        <View style={styles.chipsRow}>
                            <TouchableOpacity
                                style={[styles.chip, isExpenseActive && styles.chipActive]}
                                onPress={() => toggleFilterType('expense')}
                            >
                                <ArrowDownRight size={15} color={isExpenseActive ? 'rgba(0,0,0,0.87)' : 'rgba(0,0,0,0.38)'} />
                                <TextMalet style={[styles.chipText, isExpenseActive && styles.chipTextActive]}>{t('transactions.filters.expenses')}</TextMalet>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.chip, isSavingActive && styles.chipActive]}
                                onPress={() => toggleFilterType('saving')}
                            >
                                <ArrowUpRight size={15} color={isSavingActive ? 'rgba(0,0,0,0.87)' : 'rgba(0,0,0,0.38)'} />
                                <TextMalet style={[styles.chipText, isSavingActive && styles.chipTextActive]}>{t('transactions.filters.income')}</TextMalet>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.chip, isPendingActive && styles.chipActiveWarning]}
                                onPress={() => toggleFilterType('pending_payment')}
                            >
                                <Clock size={15} color={isPendingActive ? '#d97706' : 'rgba(0,0,0,0.38)'} />
                                <TextMalet style={[styles.chipText, isPendingActive && styles.chipTextWarning]}>{t('transactions.filters.pending')}</TextMalet>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.chip, filterDeleted && styles.chipActiveWarning]}
                                onPress={() => setFilterDeleted(!filterDeleted)}
                            >
                                <Trash2 size={15} color={filterDeleted ? '#d97706' : 'rgba(0,0,0,0.38)'} />
                                <TextMalet style={[styles.chipText, filterDeleted && styles.chipTextWarning]}>{t('transactions.filters.deleted')}</TextMalet>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>

                <View style={styles.footer}>
                    <Button
                        text={t('transactions.filters.apply')}
                        onPress={applyFilters}
                        style={{ width: '100%' }}
                    />
                </View>
            </View>
        </ModalOptions>
    );
};
