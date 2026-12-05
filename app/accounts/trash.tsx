import LayoutAuthenticated from "@/components/Layout/LayoutAuthenticated";
import { AccountItem } from "@/components/Modals/ModalAccounts/AccountItem";
import TextMalet from "@/components/TextMalet/TextMalet";
import { Account } from "@/shared/entities/Account";
import { useAccountStore } from "@/shared/stores/useAccountStore";
import IconAt from "@/svgs/dashboard/IconAt";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, FlatList, StyleSheet, TouchableOpacity, View } from "react-native";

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
        Alert.alert(
            t('trash.restoreTitle'),
            t('trash.restoreMessage', { name: account.name }),
            [
                { text: t('trash.cancel'), style: 'cancel' },
                {
                    text: t('trash.restore'),
                    onPress: async () => {
                        const success = await restoreAccount(account.id);
                        if (success) {
                            Alert.alert(t('trash.restoreSuccessTitle'), t('trash.restoreSuccessMessage'));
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
                    <ActivityIndicator size="large" color="#000" style={{ marginTop: 50 }} />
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
