import React, { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
    TouchableOpacity,
    View,
} from 'react-native';
import { ChevronDown, ChevronUp, RotateCcw, Trash2 } from 'lucide-react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { formatDate } from '@/shared/i18n/format';
import { SharedAccount } from '@/shared/entities/SharedAccount';
import { styles } from './RemovedAccountsSection.styles';

interface RemovedAccountsSectionProps {
    accounts: SharedAccount[];
    loading: boolean;
    error: string | null;
    busyId: string | null;
    hasMore: boolean;
    onRestore: (account: SharedAccount) => void;
    onHardDelete: (account: SharedAccount) => void;
    onRetry: () => void;
    onLoadMore: () => void;
}

const formatDeletedAt = (value?: Date | string | null): string | null => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;

    return formatDate(date);
};

/**
 * Papelera de S-Accounts: colapsable, con restauración y borrado definitivo.
 * La doble confirmación del borrado vive en `useSAccounts`.
 */
export const RemovedAccountsSection = memo(function RemovedAccountsSection({
    accounts,
    loading,
    error,
    busyId,
    hasMore,
    onRestore,
    onHardDelete,
    onRetry,
    onLoadMore,
}: RemovedAccountsSectionProps) {
    const { t } = useTranslation('sharedAccounts');
    const [expanded, setExpanded] = useState(false);

    return (
        <View style={styles.container}>
            <TouchableOpacity
                style={styles.header}
                onPress={() => setExpanded((value) => !value)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={t('removed.headerAccessibility', { count: accounts.length })}
            >
                <View style={styles.headerIcon}>
                    <RotateCcw size={15} color="#4a4a6a" />
                </View>
                <View style={styles.headerText}>
                    <TextMalet style={styles.title}>{t('removed.title')}</TextMalet>
                    <TextMalet style={styles.subtitle}>
                        {t('removed.subtitle')}
                    </TextMalet>
                </View>
                {accounts.length > 0 && (
                    <View style={styles.countBadge}>
                        <TextMalet style={styles.countText}>{accounts.length}</TextMalet>
                    </View>
                )}
                {expanded ? (
                    <ChevronUp size={18} color="#6b7280" />
                ) : (
                    <ChevronDown size={18} color="#6b7280" />
                )}
            </TouchableOpacity>

            {expanded && (
                <View style={styles.body}>
                    {loading && accounts.length === 0 && (
                        <View style={styles.statusRow}>
                            <ActivityIndicator size="small" color="#4a4a6a" />
                            <TextMalet style={styles.statusText}>{t('removed.loading')}</TextMalet>
                        </View>
                    )}

                    {error && (
                        <View style={styles.errorRow}>
                            <TextMalet style={styles.errorText}>{error}</TextMalet>
                            <TouchableOpacity onPress={onRetry} style={styles.retryButton}>
                                <TextMalet style={styles.retryText}>{t('common:actions.retry')}</TextMalet>
                            </TouchableOpacity>
                        </View>
                    )}

                    {!loading && !error && accounts.length === 0 && (
                        <TextMalet style={styles.emptyText}>
                            {t('removed.empty')}
                        </TextMalet>
                    )}

                    {accounts.map((account) => {
                        const busy = busyId === account.id;
                        const deletedLabel = formatDeletedAt(account.deleted_at);
                        return (
                            <View key={account.id} style={styles.card}>
                                <View style={styles.cardInfo}>
                                    <TextMalet style={styles.cardTitle} numberOfLines={1}>
                                        {account.name}
                                    </TextMalet>
                                    {account.account_id ? (
                                        <TextMalet style={styles.cardSubtitle} numberOfLines={1}>
                                            {account.account_id}
                                        </TextMalet>
                                    ) : null}
                                    {deletedLabel ? (
                                        <TextMalet style={styles.cardMeta}>
                                            {t('removed.deletedOn', { date: deletedLabel })}
                                        </TextMalet>
                                    ) : null}
                                </View>

                                <View style={styles.actions}>
                                    <TouchableOpacity
                                        onPress={() => onRestore(account)}
                                        disabled={busy}
                                        style={[styles.actionButton, busy && styles.actionDisabled]}
                                        accessibilityLabel={t('removed.restoreAccessibility', { name: account.name })}
                                    >
                                        {busy ? (
                                            <ActivityIndicator size="small" color="#111827" />
                                        ) : (
                                            <RotateCcw size={14} color="#111827" />
                                        )}
                                        <TextMalet style={styles.restoreText}>{t('removed.restore')}</TextMalet>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        onPress={() => onHardDelete(account)}
                                        disabled={busy}
                                        style={[
                                            styles.actionButton,
                                            styles.deleteButton,
                                            busy && styles.actionDisabled,
                                        ]}
                                        accessibilityLabel={t('removed.hardDeleteAccessibility', { name: account.name })}
                                    >
                                        <Trash2 size={14} color="#b91c1c" />
                                        <TextMalet style={styles.deleteText}>{t('removed.hardDelete')}</TextMalet>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        );
                    })}

                    {hasMore && !loading && accounts.length > 0 && (
                        <TouchableOpacity
                            onPress={onLoadMore}
                            style={styles.loadMoreButton}
                            accessibilityLabel={t('removed.loadMoreAccessibility')}
                        >
                            <TextMalet style={styles.loadMoreText}>{t('removed.loadMore')}</TextMalet>
                        </TouchableOpacity>
                    )}
                </View>
            )}
        </View>
    );
});
