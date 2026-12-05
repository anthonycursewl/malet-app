import TextMalet from "@/components/TextMalet/TextMalet";
import { Account } from "@/shared/entities/Account";
import { formatNumber } from "@/shared/i18n/format";
import IconAt from "@/svgs/dashboard/IconAt";
import { Eye, EyeOff, SlidersHorizontal } from "lucide-react-native";
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TouchableOpacity, View } from 'react-native';
import { styles } from './styles';

interface TransactionHeaderProps {
    selectedAccount: Account | null;
    isBalanceHidden: boolean;
    hasActiveFilters: boolean;
    toggleBalanceHidden: () => void;
    setFilterModalVisible: (visible: boolean) => void;
}

export const TransactionHeader = ({
    selectedAccount,
    isBalanceHidden,
    hasActiveFilters,
    toggleBalanceHidden,
    setFilterModalVisible
}: TransactionHeaderProps) => {
    const { t, i18n } = useTranslation('wallet');
    const formattedBalance = useMemo(() => {
        if (!selectedAccount) return '';
        return formatNumber(selectedAccount.balance, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }, [selectedAccount?.balance, i18n.language]);

    const separatorIndex = Math.max(formattedBalance.lastIndexOf('.'), formattedBalance.lastIndexOf(','));
    const balanceInteger = separatorIndex >= 0 ? formattedBalance.slice(0, separatorIndex) : formattedBalance;
    const balanceDecimal = separatorIndex >= 0 ? formattedBalance.slice(separatorIndex + 1) : '';
    const balanceSeparator = separatorIndex >= 0 ? formattedBalance.charAt(separatorIndex) : '.';

    return (
        <View style={styles.navbar}>
            <IconAt width={25} height={25} />

            <View style={styles.centerBalance}>
                {selectedAccount && (
                    <TouchableOpacity
                        onPress={toggleBalanceHidden}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={isBalanceHidden ? t('transactions.balance.show') : t('transactions.balance.hide')}
                    >
                        <TextMalet style={{ fontSize: 18, color: '#6e6e6eff' }}>
                            {isBalanceHidden ? (
                                `$***.**`
                            ) : (
                                <>
                                    ${balanceInteger}
                                    <TextMalet style={{ fontSize: 16, color: '#a8a8a8ff' }}>
                                        {balanceSeparator}{balanceDecimal}
                                    </TextMalet>
                                </>
                            )}
                            <TextMalet style={{ fontSize: 16, color: '#8d8d8dff' }}>
                                {' ' + selectedAccount.currency}
                            </TextMalet>
                        </TextMalet>

                        <View style={{ marginTop: 2 }}>
                            {isBalanceHidden ? (
                                <Eye size={14} color="#a0a0a0ff" />
                            ) : (
                                <EyeOff size={14} color="#a0a0a0ff" />
                            )}
                        </View>
                    </TouchableOpacity>
                )}

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <TextMalet style={{ fontSize: 10, color: '#a0a0a0ff' }}>
                        {selectedAccount?.name || t('transactions.selectAccount')}
                    </TextMalet>
                    {selectedAccount?.name && (
                        <TextMalet style={{ fontSize: 10, color: '#a0a0a0ff' }}>|</TextMalet>
                    )}
                    {selectedAccount?.id && (
                        <TextMalet style={{ fontSize: 10, color: '#a0a0a0ff' }}>
                            {'**** ' + selectedAccount.id.slice(8, 12)}
                        </TextMalet>
                    )}
                </View>
            </View>

            <TouchableOpacity
                onPress={() => setFilterModalVisible(true)}
                style={styles.filterButton}
                accessibilityRole="button"
                accessibilityLabel={t('transactions.filters.open')}
            >
                {hasActiveFilters && <View style={styles.filterDot} />}
                <SlidersHorizontal size={18} color={hasActiveFilters ? '#000' : 'rgba(0,0,0,0.38)'} />
            </TouchableOpacity>
        </View>
    );
};
