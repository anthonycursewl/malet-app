import { appAlert } from '@/shared/services/alerts/appAlert';
/**
 * Tarjeta de eliminación de cuenta (requisito Google Play).
 *
 * No está montada en ninguna pantalla. Para integrarla en Ajustes:
 *
 * ```tsx
 * import DeleteAccountSection from '@/components/account/DeleteAccountSection';
 * ...
 * <DeleteAccountSection
 *   onDeleted={async () => {
 *     await logoutAccount();
 *     await logoutWallet();
 *     await logout();
 *     router.replace('/');
 *   }}
 * />
 * ```
 *
 * La doble confirmación se hace con `Alert`; `onDeleted` solo se invoca cuando
 * el backend confirma el borrado y debe encargarse de limpiar la sesión local.
 */
import {
  Feather } from '@expo/vector-icons';
import { useCallback,
  useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator,
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle } from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { deleteMyAccount } from '@/shared/services/account/account.service';
import { spacing } from '@/shared/theme';

interface DeleteAccountSectionProps {
    /** Cierra la sesión y navega fuera de la app tras eliminar la cuenta. */
    onDeleted: () => void | Promise<void>;
    style?: StyleProp<ViewStyle>;
}

export default function DeleteAccountSection({
    onDeleted,
    style,
}: DeleteAccountSectionProps) {
    const { t } = useTranslation('settings');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const performDelete = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await deleteMyAccount();

            if (result.error || !result.response?.success) {
                setError(result.error ?? t('deleteAccount.error'));
                return;
            }

            // La cuenta ya no existe: cualquier fallo al limpiar la sesión
            // local no debe mostrar un error de borrado.
            try {
                await onDeleted();
            } catch {
                // El consumidor puede reintentar el cierre local por su cuenta.
            } finally {
                setLoading(false);
            }
        } catch {
            setError(t('deleteAccount.error'));
        } finally {
            setLoading(false);
        }
    }, [onDeleted, t]);

    const confirmDelete = useCallback(() => {
        appAlert.alert(
            t('deleteAccount.alerts.title'),
            t('deleteAccount.alerts.message'),
            [
                { text: t('deleteAccount.alerts.cancel'), style: 'cancel' },
                {
                    text: t('deleteAccount.alerts.continue'),
                    style: 'destructive',
                    onPress: () => {
                        appAlert.alert(
                            t('deleteAccount.alerts.confirmTitle'),
                            t('deleteAccount.alerts.confirmMessage'),
                            [
                                { text: t('deleteAccount.alerts.cancel'), style: 'cancel' },
                                {
                                    text: t('deleteAccount.alerts.confirmButton'),
                                    style: 'destructive',
                                    onPress: () => {
                                        void performDelete();
                                    },
                                },
                            ]
                        );
                    },
                },
            ]
        );
    }, [performDelete, t]);

    return (
        <View style={[styles.wrapper, style]}>
            <View style={styles.card}>
                <View style={styles.headerRow}>
                    <View style={styles.iconWrap}>
                        <Feather name="trash-2" size={17} color="#b91c1c" />
                    </View>
                    <View style={styles.headerText}>
                        <TextMalet style={styles.title}>{t('deleteAccount.title')}</TextMalet>
                        <TextMalet style={styles.subtitle}>
                            {t('deleteAccount.subtitle')}
                        </TextMalet>
                    </View>
                </View>

                <TextMalet style={styles.description}>
                    {t('deleteAccount.description')}
                </TextMalet>

                <View style={styles.notice}>
                    <Feather name="alert-triangle" size={14} color="#92400e" />
                    <TextMalet style={styles.noticeText}>
                        {t('deleteAccount.notice')}
                    </TextMalet>
                </View>

                {error ? (
                    <TextMalet style={styles.error} accessibilityRole="alert">
                        {error}
                    </TextMalet>
                ) : null}

                <TouchableOpacity
                    style={[styles.button, loading && styles.buttonDisabled]}
                    onPress={confirmDelete}
                    disabled={loading}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel={t('deleteAccount.accessibilityButton')}
                    accessibilityHint={t('deleteAccount.accessibilityHint')}
                    accessibilityState={{ disabled: loading, busy: loading }}
                >
                    {loading ? (
                        <ActivityIndicator size="small" color="#b91c1c" />
                    ) : (
                        <Feather name="trash-2" size={16} color="#b91c1c" />
                    )}
                    <TextMalet style={styles.buttonText}>
                        {loading
                            ? t('deleteAccount.buttonBusy')
                            : t('deleteAccount.button')}
                    </TextMalet>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        width: '100%',
    },
    card: {
        borderWidth: 1,
        borderColor: '#fecaca',
        borderRadius: 14,
        backgroundColor: '#ffffff',
        padding: 14,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    iconWrap: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: '#fef2f2',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerText: {
        flex: 1,
    },
    title: {
        fontSize: 15,
        fontWeight: '600',
        color: '#0f172a',
    },
    subtitle: {
        marginTop: 2,
        fontSize: 12,
        color: '#64748b',
    },
    description: {
        marginTop: spacing.small,
        fontSize: 12,
        lineHeight: 17,
        color: '#475569',
    },
    notice: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        marginTop: spacing.small,
        padding: 10,
        borderRadius: 10,
        backgroundColor: '#fffbeb',
    },
    noticeText: {
        flex: 1,
        fontSize: 11,
        lineHeight: 16,
        color: '#92400e',
    },
    error: {
        marginTop: spacing.small,
        fontSize: 12,
        lineHeight: 16,
        color: '#b91c1c',
    },
    button: {
        minHeight: 48,
        marginTop: spacing.medium,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#fecaca',
        backgroundColor: '#ffffff',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: spacing.medium,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    buttonText: {
        fontSize: 15,
        fontWeight: '600',
        color: '#b91c1c',
    },
});
