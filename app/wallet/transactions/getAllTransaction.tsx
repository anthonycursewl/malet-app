import LayoutAuthenticated from "@/components/Layout/LayoutAuthenticated";
import ModalAccounts from "@/components/Modals/ModalAccounts/ModalAccounts";
import TextMalet from "@/components/TextMalet/TextMalet";
import LastTransactions from "@/components/dashboard/LastTransactions";
import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { Plus } from 'lucide-react-native';
import { Animated, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import Button from "@/components/Button/Button";

import { EmptyAccountState } from "@/components/Transactions/EmptyAccountState";
import { FilterModal } from "@/components/Transactions/FilterModal";
import { SkeletonLoader, SkeletonTransactionItem } from "@/components/Transactions/LoadingStates";
import { MonthNavigator } from "@/components/Transactions/MonthNavigator";
import { TagList } from "@/components/Transactions/TagList";
import { TransactionFooter } from "@/components/Transactions/TransactionFooter";
import { TransactionHeader } from "@/components/Transactions/TransactionHeader";
import { useTransactions } from "@/components/Transactions/hooks/useTransactions";
import { SkeletonShimmer } from "@/components/cuaderno/Skeletons";

export default function GetAllTransaction() {
    const { t } = useTranslation('wallet');
    const {
        loadingWallet,
        isFiltering,
        transactions,
        paginationTransactions,
        selectedAccount,
        isBalanceHidden,
        modalVisible,
        filterModalVisible,
        filterTypes,
        selectedMonth,
        maxMonth,
        monthLabel,
        selectedTags,
        contentFadeAnim,
        showSkeleton,
        toggleBalanceHidden,
        openFilterModal,
        closeFilterModal,
        handleOpenModal,
        handleCloseModal,
        handleRefresh,
        handleEndReached,
        applyFilters,
        toggleFilterType,
        clearFilters,
        changeMonth,
        goToCurrentMonth,
        onToggleTag,
        hasActiveFilters,
        buttonText,
        filterDeleted,
        setFilterDeleted
    } = useTransactions();

    return (
        <View style={styles.container}>
            <LayoutAuthenticated>
                {showSkeleton ? (
                    <SkeletonLoader />
                ) : (
                    <View style={styles.contentContainer}>
                        <TransactionHeader
                            selectedAccount={selectedAccount}
                            isBalanceHidden={isBalanceHidden}
                            hasActiveFilters={hasActiveFilters}
                            toggleBalanceHidden={toggleBalanceHidden}
                            setFilterModalVisible={openFilterModal}
                        />

                        <MonthNavigator
                            month={selectedMonth}
                            maxMonth={maxMonth}
                            onChangeMonth={changeMonth}
                            onSelectCurrentMonth={goToCurrentMonth}
                        />

                        <TagList
                            selectedTags={selectedTags}
                            onToggleTag={onToggleTag}
                        />

                        <View style={styles.addButtonContainer}>
                            <Button
                                text={t('transactions.new')}
                                onPress={() => router.push('/wallet/add?type=expense')}
                                icon={<Plus size={18} color="#f4f4f5" />}
                                style={styles.addButton}
                            />
                        </View>

                        {isFiltering ? (
                            <SkeletonShimmer style={{ paddingHorizontal: 16 }}>
                                {Array.from({ length: 9 }).map((_, i) => (
                                    <SkeletonTransactionItem key={i} delay={i * 100} />
                                ))}
                            </SkeletonShimmer>
                        ) : (
                            <Animated.View style={[styles.listWrapper, { opacity: contentFadeAnim }]}>
                                {selectedAccount ? (
                                    <FlashList
                                        data={transactions as any}
                                        keyExtractor={(item: any) => item.id.toString()}
                                        renderItem={({ item }: any) => <LastTransactions item={item} />}
                                        showsVerticalScrollIndicator={false}
                                        contentContainerStyle={styles.transactionsList}
                                        style={{ flex: 1 }}
                                        ListEmptyComponent={
                                            !loadingWallet ? (
                                                <TextMalet style={styles.emptyListText}>
                                                    {t('transactions.emptyMonth', { month: monthLabel })}
                                                </TextMalet>
                                            ) : null
                                        }
                                        ListFooterComponent={
                                            loadingWallet && transactions.length > 0 && !paginationTransactions.isEnd ? (
                                                <SkeletonShimmer style={styles.footerSkeleton}>
                                                    <SkeletonTransactionItem delay={0} />
                                                    <SkeletonTransactionItem delay={100} />
                                                </SkeletonShimmer>
                                            ) : null
                                        }
                                        onRefresh={handleRefresh}
                                        refreshing={loadingWallet && transactions.length === 0 && !isFiltering}
                                        onEndReached={handleEndReached}
                                        onEndReachedThreshold={0.4}
                                    />
                                ) : (
                                    <EmptyAccountState />
                                )}
                            </Animated.View>
                        )}
                    </View>
                )}
            </LayoutAuthenticated>

            {!showSkeleton && (
                <TransactionFooter
                    buttonText={buttonText}
                    onPress={handleOpenModal}
                />
            )}

            <ModalAccounts
                visible={modalVisible}
                onClose={handleCloseModal}
            />

            <FilterModal
                visible={filterModalVisible}
                onClose={closeFilterModal}
                filterTypes={filterTypes}
                toggleFilterType={toggleFilterType}
                filterDeleted={filterDeleted}
                setFilterDeleted={setFilterDeleted}
                clearFilters={clearFilters}
                applyFilters={applyFilters}
            />

        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    contentContainer: {
        flex: 1,
        marginHorizontal: -14,
    },
    listWrapper: {
        flex: 1,
        marginTop: -10,
    },
    transactionsList: {
        paddingHorizontal: 16,
    },
    emptyListText: {
        textAlign: 'center',
        marginTop: 20,
        color: '#888',
    },
    footerSkeleton: {
        paddingHorizontal: 0,
        paddingBottom: 10,
        overflow: 'hidden'
    },
    addButtonContainer: {
        paddingHorizontal: 16,
        marginBottom: 20,
    },
    addButton: {
        width: '100%',
    },
});
