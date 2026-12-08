import { appAlert } from '@/shared/services/alerts/appAlert';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import Button from '@/components/Button/Button';
import { InputField } from '@/components/AddWallet/InputField';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import TextMalet from '@/components/TextMalet/TextMalet';
import CuadernoHeader from '@/components/cuaderno/CuadernoHeader';
import ModalOptions from '@/components/shared/ModalOptions';
import { SummaryCardsSkeleton } from '@/components/cuaderno/Skeletons';
import { currencyOf, formatMoney, formatSaleDate, notify } from '@/components/cuaderno/format';
import { CustomerStats } from '@/shared/entities/SalesModule';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useSalesModuleStore } from '@/shared/stores/useSalesModuleStore';

const WEEKDAYS = [
    'weekdays.sun',
    'weekdays.mon',
    'weekdays.tue',
    'weekdays.wed',
    'weekdays.thu',
    'weekdays.fri',
    'weekdays.sat',
];

/** Detalle del cliente: compras, hábitos y productos favoritos. */
export default function CustomerDetailScreen() {
    const { t } = useTranslation('sales');
    const { store: storeId, id: customerId } = useLocalSearchParams<{ store: string; id?: string }>();
    const user = useAuthStore((s) => s.user);
    const customers = useSalesModuleStore((s) => s.customers);
    const fetchCustomerStats = useSalesModuleStore((s) => s.fetchCustomerStats);
    const updateCustomer = useSalesModuleStore((s) => s.updateCustomer);
    const unlinkCustomer = useSalesModuleStore((s) => s.unlinkCustomer);
    const hardDeleteCustomer = useSalesModuleStore((s) => s.hardDeleteCustomer);
    const currency = useSalesModuleStore((s) => currencyOf(s.currentStore));

    const customer = customers.find((c) => c.id === customerId) ?? null;

    const [stats, setStats] = useState<CustomerStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [editOpen, setEditOpen] = useState(false);
    const [name, setName] = useState(customer?.name ?? '');
    const [phone, setPhone] = useState(customer?.phone ?? '');
    const [email, setEmail] = useState(customer?.email ?? '');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!customerId) return;
        let mounted = true;
        (async () => {
            const { stats: fetched, error } = await fetchCustomerStats(customerId);
            if (!mounted) return;
            if (error || !fetched) {
                notify('error', error ?? t('customerDetail.loadError'));
                setLoading(false);
                return;
            }
            setStats(fetched);
            setLoading(false);
        })();
        return () => {
            mounted = false;
        };
    }, [customerId, fetchCustomerStats, t]);

    const openEdit = () => {
        setName(customer?.name ?? '');
        setPhone(customer?.phone ?? '');
        setEmail(customer?.email ?? '');
        setEditOpen(true);
    };

    const saveEdit = async () => {
        if (!customerId) return;
        const trimmed = name.trim();
        if (!trimmed) {
            notify('error', t('customerDetail.nameEmpty'));
            return;
        }
        setSaving(true);
        const err = await updateCustomer(customerId, {
            name: trimmed,
            phone: phone.trim(),
            email: email.trim(),
        });
        setSaving(false);
        if (err) {
            notify('error', err);
            return;
        }
        setEditOpen(false);
        notify('success', t('customerDetail.updated'));
    };

    const confirmUnlink = () => {
        if (!customerId) return;
        appAlert.alert(
            t('customerDetail.unlinkTitle'),
            t('customerDetail.unlinkMessage'),
            [
                { text: t('common:actions.cancel'), style: 'cancel' },
                {
                    text: t('customerDetail.remove'),
                    style: 'destructive',
                    onPress: async () => {
                        const err = await unlinkCustomer(customerId);
                        if (err) {
                            notify('error', err);
                            return;
                        }
                        notify('success', t('customerDetail.unlinked'));
                        if (router.canGoBack()) router.back();
                    },
                },
            ]
        );
    };

    const confirmHardDelete = () => {
        if (!customerId) return;
        appAlert.alert(
            t('customerDetail.hardDeleteTitle'),
            t('customerDetail.hardDeleteMessage'),
            [
                { text: t('common:actions.cancel'), style: 'cancel' },
                {
                    text: t('common:actions.delete'),
                    style: 'destructive',
                    onPress: async () => {
                        const err = await hardDeleteCustomer(customerId);
                        if (err) {
                            notify('error', err);
                            return;
                        }
                        notify('success', t('customerDetail.deleted'));
                        if (router.canGoBack()) router.back();
                    },
                },
            ]
        );
    };

    const isCreator = !!customer && (customer.created_by ?? null) === user?.id;
    const maxWeekday = Math.max(1, ...(stats?.by_weekday ?? []).map((d) => d.sales));

    return (
        <LayoutAuthenticated>
            <View style={styles.container}>
                <CuadernoHeader
                    title={customer?.name ?? t('customerDetail.title')}
                    subtitle={customer?.phone || customer?.email || t('common.noContact')}
                />

                {loading ? (
                    <SummaryCardsSkeleton />
                ) : (
                    <ScrollView
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Resumen */}
                        <View style={styles.grid}>
                            <StatCard label={t('customerDetail.purchases')} value={String(stats?.purchase_count ?? 0)} />
                            <StatCard label={t('customerDetail.units')} value={String(stats?.units_bought ?? 0)} />
                            <StatCard
                                label={t('customerDetail.totalSpent')}
                                value={formatMoney(stats?.total_spent ?? 0, currency)}
                            />
                            <StatCard
                                label={t('customerDetail.averageTicket')}
                                value={formatMoney(stats?.average_ticket ?? 0, currency)}
                                highlight
                            />
                        </View>

                        {/* Frecuencia */}
                        <View style={styles.card}>
                            <TextMalet style={styles.cardTitle}>{t('customerDetail.frequencyTitle')}</TextMalet>
                            <TextMalet style={styles.frequency}>
                                {stats?.average_days_between != null
                                    ? t('customerDetail.frequencyValue', { days: stats.average_days_between })
                                    : t('customerDetail.frequencyUnknown')}
                            </TextMalet>
                            <View style={styles.datesRow}>
                                <View style={{ flex: 1 }}>
                                    <TextMalet style={styles.metaLabel}>{t('customerDetail.firstPurchase')}</TextMalet>
                                    <TextMalet style={styles.metaValue}>
                                        {stats?.first_purchase_at
                                            ? formatSaleDate(stats.first_purchase_at)
                                            : t('common.notAvailable')}
                                    </TextMalet>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <TextMalet style={styles.metaLabel}>{t('customerDetail.lastPurchase')}</TextMalet>
                                    <TextMalet style={styles.metaValue}>
                                        {stats?.last_purchase_at
                                            ? formatSaleDate(stats.last_purchase_at)
                                            : t('common.notAvailable')}
                                    </TextMalet>
                                </View>
                            </View>
                        </View>

                        {/* Días en que compra */}
                        <View style={styles.card}>
                            <TextMalet style={styles.cardTitle}>{t('customerDetail.weekdaysTitle')}</TextMalet>
                            <View style={styles.weekRow}>
                                {WEEKDAYS.map((labelKey, index) => {
                                    const point = stats?.by_weekday.find((d) => d.weekday === index);
                                    const sales = point?.sales ?? 0;
                                    const height = Math.max(4, (sales / maxWeekday) * 54);
                                    return (
                                        <View key={labelKey} style={styles.weekCol}>
                                            <TextMalet style={styles.weekValue}>
                                                {sales > 0 ? sales : ''}
                                            </TextMalet>
                                            <View
                                                style={[
                                                    styles.weekBar,
                                                    {
                                                        height,
                                                        backgroundColor:
                                                            sales > 0 ? '#111' : '#e9e9ec',
                                                    },
                                                ]}
                                            />
                                            <TextMalet style={styles.weekLabel}>{t(labelKey)}</TextMalet>
                                        </View>
                                    );
                                })}
                            </View>
                        </View>

                        {/* Productos favoritos */}
                        {(stats?.top_products ?? []).length > 0 && (
                            <View style={styles.card}>
                                <TextMalet style={styles.cardTitle}>{t('customerDetail.topProducts')}</TextMalet>
                                {stats!.top_products.map((product) => (
                                    <View key={product.product_id} style={styles.listRow}>
                                        <TextMalet style={styles.listName} numberOfLines={1}>
                                            {product.product_name}
                                        </TextMalet>
                                        <TextMalet style={styles.listValue}>
                                            {t('common.unitsShort', { count: product.units })} ·{' '}
                                            {formatMoney(product.revenue, currency)}
                                        </TextMalet>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Métodos de cobro */}
                        {(stats?.top_payment_methods ?? []).length > 0 && (
                            <View style={styles.card}>
                                <TextMalet style={styles.cardTitle}>
                                    {t('customerDetail.topPayments')}
                                </TextMalet>
                                {stats!.top_payment_methods.map((method, index) => (
                                    <View key={`${method.payment_method_id}-${index}`} style={styles.listRow}>
                                        <TextMalet style={styles.listName}>
                                            {method.name ?? t('common.noMethod')}
                                        </TextMalet>
                                        <TextMalet style={styles.listValue}>
                                            {t('common.saleCount', { count: method.sales })}
                                        </TextMalet>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Compras recientes */}
                        {(stats?.recent_sales ?? []).length > 0 && (
                            <View style={styles.card}>
                                <TextMalet style={styles.cardTitle}>{t('customerDetail.recentPurchases')}</TextMalet>
                                {stats!.recent_sales.map((sale) => (
                                    <TouchableOpacity
                                        key={sale.id}
                                        style={styles.saleRow}
                                        activeOpacity={0.7}
                                        onPress={() =>
                                            router.push({
                                                pathname: '/cuaderno/sale-detail',
                                                params: { store: storeId, id: sale.id },
                                            } as any)
                                        }
                                    >
                                        <View style={{ flex: 1 }}>
                                            <TextMalet style={styles.listName}>
                                                {formatSaleDate(sale.sold_at)}
                                            </TextMalet>
                                            <TextMalet style={styles.metaLabel}>
                                                {t('common.unitCount', { count: sale.items })}
                                            </TextMalet>
                                        </View>
                                        <TextMalet style={styles.listValue}>
                                            {formatMoney(sale.total, currency)}
                                        </TextMalet>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}

                        <Button text={t('customerDetail.editCustomer')} onPress={openEdit} style={styles.actionBtn} />

                        <View style={styles.dangerZone}>
                            <Button
                                text={t('customerDetail.removeFromStore')}
                                onPress={confirmUnlink}
                                style={styles.dangerBtn}
                                labelStyle={styles.dangerLabel}
                            />
                            {isCreator && (
                                <Button
                                    text={t('customerDetail.deletePermanently')}
                                    onPress={confirmHardDelete}
                                    style={styles.dangerBtn}
                                    labelStyle={styles.dangerLabel}
                                />
                            )}
                        </View>
                    </ScrollView>
                )}
            </View>

            <ModalOptions visible={editOpen} onClose={() => setEditOpen(false)} heightRatio={0.62}>
                <TextMalet style={styles.modalTitle}>{t('customerDetail.editCustomer')}</TextMalet>
                <View style={styles.modalBody}>
                    <InputField
                        label={t('customerDetail.name')}
                        placeholder={t('customerDetail.namePlaceholder')}
                        value={name}
                        onChangeText={setName}
                        autoCapitalize="words"
                    />
                    <InputField
                        label={t('customerDetail.phone')}
                        placeholder={t('customerDetail.phonePlaceholder')}
                        value={phone}
                        onChangeText={setPhone}
                        keyboardType="phone-pad"
                    />
                    <InputField
                        label={t('customerDetail.email')}
                        placeholder={t('customerDetail.emailPlaceholder')}
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                    />
                    <TextMalet style={styles.modalHint}>
                        {t('customerDetail.editHint')}
                    </TextMalet>
                    <Button text={t('customerDetail.save')} onPress={saveEdit} loading={saving} />
                </View>
            </ModalOptions>
        </LayoutAuthenticated>
    );
}

function StatCard({
    label,
    value,
    highlight,
}: {
    label: string;
    value: string;
    highlight?: boolean;
}) {
    return (
        <View style={[styles.statCard, highlight && styles.statCardHighlight]}>
            <TextMalet style={[styles.statLabel, highlight && styles.statLabelHighlight]}>
                {label}
            </TextMalet>
            <TextMalet style={[styles.statValue, highlight && styles.statValueHighlight]}>
                {value}
            </TextMalet>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'white',
        paddingHorizontal: 4,
    },
    scrollContent: {
        paddingBottom: 48,
        gap: 14,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    statCard: {
        flexBasis: '48%',
        flexGrow: 1,
        backgroundColor: '#fafafa',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.06)',
        borderRadius: 14,
        paddingVertical: 12,
        paddingHorizontal: 14,
        gap: 3,
    },
    statCardHighlight: {
        backgroundColor: '#111',
        borderColor: '#111',
    },
    statLabel: {
        fontSize: 11,
        fontWeight: '600',
        color: 'rgba(0,0,0,0.45)',
    },
    statLabelHighlight: {
        color: 'rgba(255,255,255,0.6)',
    },
    statValue: {
        fontSize: 16,
        fontWeight: '700',
        color: '#111',
        letterSpacing: -0.3,
    },
    statValueHighlight: {
        color: '#fff',
    },
    card: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.08)',
        borderRadius: 16,
        padding: 14,
        gap: 8,
    },
    cardTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: 'rgba(0,0,0,0.55)',
        textTransform: 'uppercase',
        letterSpacing: 0.8,
    },
    frequency: {
        fontSize: 15,
        fontWeight: '700',
        color: '#111',
    },
    datesRow: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 4,
    },
    metaLabel: {
        fontSize: 11,
        color: 'rgba(0,0,0,0.45)',
    },
    metaValue: {
        fontSize: 13,
        fontWeight: '600',
        color: '#111',
        marginTop: 2,
    },
    weekRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 6,
        paddingTop: 8,
    },
    weekCol: {
        flex: 1,
        alignItems: 'center',
        gap: 4,
    },
    weekValue: {
        fontSize: 10,
        fontWeight: '700',
        color: '#111',
        height: 12,
    },
    weekBar: {
        width: '100%',
        borderRadius: 6,
    },
    weekLabel: {
        fontSize: 10,
        color: 'rgba(0,0,0,0.45)',
        fontWeight: '600',
    },
    listRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingVertical: 7,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.05)',
    },
    listName: {
        fontSize: 13.5,
        fontWeight: '600',
        color: '#111',
        flexShrink: 1,
    },
    listValue: {
        fontSize: 12.5,
        fontWeight: '700',
        color: '#111',
    },
    saleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.05)',
    },
    actionBtn: {
        width: '100%',
    },
    dangerZone: {
        gap: 8,
    },
    dangerBtn: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(220,38,38,0.35)',
        width: '100%',
    },
    dangerLabel: {
        color: '#dc2626',
    },
    modalTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: '#111',
    },
    modalBody: {
        gap: 12,
        marginTop: 12,
    },
    modalHint: {
        fontSize: 12,
        color: 'rgba(0,0,0,0.45)',
        lineHeight: 17,
    },
});
