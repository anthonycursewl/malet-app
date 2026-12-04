import React, { memo, useState } from 'react';
import {
    ActivityIndicator,
    TouchableOpacity,
    View,
} from 'react-native';
import { ChevronDown, ChevronUp, RotateCcw, Trash2 } from 'lucide-react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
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

const formatDeletedAt = (value?: Date | string | null) => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `Eliminada el ${day}/${month}/${date.getFullYear()}`;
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
    const [expanded, setExpanded] = useState(false);
    const countLabel = accounts.length === 1 ? '1 cuenta' : `${accounts.length} cuentas`;

    return (
        <View style={styles.container}>
            <TouchableOpacity
                style={styles.header}
                onPress={() => setExpanded((value) => !value)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={`Cuentas eliminadas, ${countLabel}`}
            >
                <View style={styles.headerIcon}>
                    <RotateCcw size={15} color="#4a4a6a" />
                </View>
                <View style={styles.headerText}>
                    <TextMalet style={styles.title}>Eliminadas</TextMalet>
                    <TextMalet style={styles.subtitle}>
                        Puedes restaurarlas o borrarlas definitivamente.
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
                            <TextMalet style={styles.statusText}>Cargando papelera…</TextMalet>
                        </View>
                    )}

                    {error && (
                        <View style={styles.errorRow}>
                            <TextMalet style={styles.errorText}>{error}</TextMalet>
                            <TouchableOpacity onPress={onRetry} style={styles.retryButton}>
                                <TextMalet style={styles.retryText}>Reintentar</TextMalet>
                            </TouchableOpacity>
                        </View>
                    )}

                    {!loading && !error && accounts.length === 0 && (
                        <TextMalet style={styles.emptyText}>
                            No hay cuentas eliminadas.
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
                                        <TextMalet style={styles.cardMeta}>{deletedLabel}</TextMalet>
                                    ) : null}
                                </View>

                                <View style={styles.actions}>
                                    <TouchableOpacity
                                        onPress={() => onRestore(account)}
                                        disabled={busy}
                                        style={[styles.actionButton, busy && styles.actionDisabled]}
                                        accessibilityLabel={`Restaurar ${account.name}`}
                                    >
                                        {busy ? (
                                            <ActivityIndicator size="small" color="#111827" />
                                        ) : (
                                            <RotateCcw size={14} color="#111827" />
                                        )}
                                        <TextMalet style={styles.restoreText}>Restaurar</TextMalet>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        onPress={() => onHardDelete(account)}
                                        disabled={busy}
                                        style={[
                                            styles.actionButton,
                                            styles.deleteButton,
                                            busy && styles.actionDisabled,
                                        ]}
                                        accessibilityLabel={`Eliminar definitivamente ${account.name}`}
                                    >
                                        <Trash2 size={14} color="#b91c1c" />
                                        <TextMalet style={styles.deleteText}>Borrar definitivo</TextMalet>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        );
                    })}

                    {hasMore && !loading && accounts.length > 0 && (
                        <TouchableOpacity
                            onPress={onLoadMore}
                            style={styles.loadMoreButton}
                            accessibilityLabel="Cargar más cuentas eliminadas"
                        >
                            <TextMalet style={styles.loadMoreText}>Cargar más</TextMalet>
                        </TouchableOpacity>
                    )}
                </View>
            )}
        </View>
    );
});
