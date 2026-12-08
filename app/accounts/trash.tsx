import { appAlert } from '@/shared/services/alerts/appAlert';
import LayoutAuthenticated from "@/components/Layout/LayoutAuthenticated";
import { AccountItem } from "@/components/Modals/ModalAccounts/AccountItem";
import { SkeletonBlock, SkeletonShimmer } from "@/components/cuaderno/Skeletons";
import TextMalet from "@/components/TextMalet/TextMalet";
import { Account } from "@/shared/entities/Account";
import { useAccountStore } from "@/shared/stores/useAccountStore";
import IconAt from "@/svgs/dashboard/IconAt";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";

export default function TrashAccounts() {
    const { t } = useTranslation('accounts');
    const deletedAccounts = useAccountStore(s => s.deletedAccounts);
    const getDeletedAccounts = useAccountStore(s => s.getDeletedAccounts);
    const restoreAccount = useAccountStore(s => s.restoreAccount);
    const loading = useAccountStore(s => s.loading);

    useEffect(() => {
        getDeletedAccounts({ refresh: true });
    }, [getDeletedAccounts]);

    const handleRestore = useCallback((account: Account) => {
        appAlert.alert(
            t('trash.restoreTitle'),
            t('trash.restoreMessage', { name: account.name }),
            [
                { text: t('trash.cancel'), style: 'cancel' },
                {
                    text: t('trash.restore'),
                    onPress: async () => {
                        const success = await restoreAccount(account.id);
                        if (success) {
                            appAlert.alert(t('trash.restoreSuccessTitle'), t('trash.restoreSuccessMessage'));
                        }
                    }
                }
            ]
        );
    }, [restoreAccount, t]);

    const renderItem = useCallback(({ item, index }: { item: Account; index: number }) => (
        <AccountItem
            account={item}
            onPress={handleRestore}
            isLast={index === deletedAccounts.length - 1}
        />
    ), [handleRestore, deletedAccounts.length]);

    const handleEndReached = useCallback(() => {
        getDeletedAccounts({ refresh: false });
    }, [getDeletedAccounts]);

    const keyExtractor = useCallback((item: Account) => item.id, []);

    const renderEmpty = useCallback(() => (
        <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
                <IconAt width={60} height={60} fill="#ccc" />
            </View>
            <TextMalet style={styles.emptyTitle}>
                {t('trash.emptyTitle')}
            </TextMalet>
            <TextMalet style={styles.emptyText}>
                {t('trash.emptyText')}
            </TextMalet>
        </View>
    ), [t]);

    const renderHeader = useMemo(() => (
        <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                <TextMalet style={styles.backText}>← {t('trash.back')}</TextMalet>
            </TouchableOpacity>
            <TextMalet style={styles.textTitle}>{t('trash.title')}</TextMalet>
        </View>
    ), [t]);

    if (loading && deletedAccounts.length === 0) {
        return (
            <LayoutAuthenticated>
                <View style={styles.container}>
                    {renderHeader}

                    <TextMalet style={styles.description}>
                        {t('trash.description')}
                    </TextMalet>

                    <AccountsTrashSkeleton />
                </View>
            </LayoutAuthenticated>
        );
    }

    return (
        <LayoutAuthenticated>
            <View style={styles.container}>
                {renderHeader}

                <TextMalet style={styles.description}>
                    {t('trash.description')}
                </TextMalet>

                <FlatList
                    data={deletedAccounts}
                    keyExtractor={keyExtractor}
                    contentContainerStyle={deletedAccounts.length === 0 ? styles.flex1 : styles.paddingBottom50}
                    renderItem={renderItem}
                    onEndReached={handleEndReached}
                    onEndReachedThreshold={0.5}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={renderEmpty}
                />
            </View>
        </LayoutAuthenticated>
    );
}

/** Filas de cuentas eliminadas: mismo alto y separadores que `AccountItem`. */
function AccountsTrashSkeleton({ rows = 6 }: { rows?: number }) {
    return (
        <SkeletonShimmer>
            {Array.from({ length: rows }).map((_, index) => (
                <View
                    key={index}
                    style={[
                        styles.skeletonRow,
                        index === rows - 1 && styles.skeletonRowLast,
                    ]}
                >
                    <SkeletonBlock w={40} h={40} r={20} />
                    <View style={styles.skeletonTexts}>
                        <SkeletonBlock w={132} h={16} r={5} />
                        <SkeletonBlock w={84} h={12} r={4} style={styles.skeletonBalance} />
                    </View>
                </View>
            ))}
        </SkeletonShimmer>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'white',
        paddingHorizontal: 8,
    },
    flex1: {
        flex: 1,
    },
    paddingBottom50: {
        paddingBottom: 50,
    },
    header: {
        marginTop: 10,
        marginBottom: 10,
    },
    backButton: {
        marginBottom: 12,
    },
    backText: {
        fontSize: 16,
        color: '#666',
        fontWeight: '500',
    },
    textTitle: {
        fontSize: 22,
        fontWeight: '700'
    },
    description: {
        fontSize: 13,
        color: '#888',
        marginBottom: 20,
    },
    skeletonRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.08)',
    },
    skeletonRowLast: {
        borderBottomWidth: 0,
    },
    skeletonTexts: {
        flex: 1,
        marginLeft: 16,
        gap: 6,
    },
    skeletonBalance: {
        marginTop: 1,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 24,
        marginTop: 40,
    },
    emptyIconContainer: {
        marginBottom: 16,
        opacity: 0.5,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1a1a1a',
        textAlign: 'center',
        marginBottom: 8,
    },
    emptyText: {
        color: '#666',
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
    }
});
