import { appAlert } from '@/shared/services/alerts/appAlert';
import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import SubscriptionIcon from '@/components/subscriptions/SubscriptionIcon';
import SubscriptionStatusBadge from '@/components/subscriptions/SubscriptionStatusBadge';
import TextMalet from '@/components/TextMalet/TextMalet';
import {
  cycleLabelKey,
  daysUntil,
  formatSubscriptionAmount,
  getCategoryOption,
  parseDateOnly,
  } from '@/shared/entities/Subscription';
import { formatDate,
  formatDateTime } from '@/shared/i18n/format';
import { useSubscriptionsStore } from '@/shared/stores/useSubscriptionsStore';
import { Feather } from '@expo/vector-icons';
import { router,
  useLocalSearchParams } from 'expo-router';
import React,
  { useCallback,
  useEffect,
  useMemo,
  useRef,
  useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View
} from 'react-native';

function InfoRow({
  label,
  value,
  multiline = false,
}: {
  label: string;
  value: string;
  multiline?: boolean;
}) {
  return (
    <View style={[styles.infoRow, multiline && styles.infoRowMultiline]}>
      <TextMalet style={styles.infoLabel}>{label}</TextMalet>
      <TextMalet
        style={[styles.infoValue, multiline && styles.infoValueMultiline]}
        numberOfLines={multiline ? undefined : 1}
      >
        {value}
      </TextMalet>
    </View>
  );
}

export default function SubscriptionDetailScreen() {
  const { t } = useTranslation('subscriptions');
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const subscriptions = useSubscriptionsStore((state) => state.subscriptions);
  const loaded = useSubscriptionsStore((state) => state.loaded);
  const loading = useSubscriptionsStore((state) => state.loading);
  const loadSubscriptions = useSubscriptionsStore(
    (state) => state.loadSubscriptions
  );
  const storeError = useSubscriptionsStore((state) => state.error);
  const updateSubscription = useSubscriptionsStore(
    (state) => state.updateSubscription
  );
  const deleteSubscription = useSubscriptionsStore(
    (state) => state.deleteSubscription
  );
  const restoreSubscription = useSubscriptionsStore(
    (state) => state.restoreSubscription
  );
  const markCharged = useSubscriptionsStore((state) => state.markCharged);

  const [busy, setBusy] = useState<
    'charge' | 'status' | 'delete' | 'restore' | null
  >(null);
  const requestedRef = useRef(false);

  useEffect(() => {
    if (id && !loaded && !loading && !requestedRef.current) {
      requestedRef.current = true;
      void loadSubscriptions();
    }
  }, [id, loaded, loading, loadSubscriptions]);

  const subscription = useMemo(
    () => (id ? subscriptions.find((item) => item.id === id) ?? null : null),
    [id, subscriptions]
  );

  const handleMarkCharged = useCallback(() => {
    if (!id || !subscription) return;

    appAlert.confirm({
      title: t('detail.markChargedTitle'),
      message: t('detail.markChargedMessage', { name: subscription.name }),
      confirmText: t('detail.markCharged'),
      cancelText: t('common:actions.cancel'),
      loadingText: t('detail.markingCharged'),
      successText: t('detail.markChargedDone'),
      errorText: t('detail.actionError'),
      onConfirm: async () => {
        setBusy('charge');
        try {
          const result = await markCharged(id);
          if (result.error) throw new Error(result.error);
        } finally {
          setBusy(null);
        }
      },
    });
  }, [id, markCharged, subscription, t]);

  const handleToggleStatus = useCallback(() => {
    if (!id || !subscription) return;

    const isActive = subscription.status === 'active';
    const nextStatus = isActive ? 'paused' : 'active';

    appAlert.confirm({
      title: isActive
        ? t('detail.pauseTitle')
        : t('detail.activateTitle'),
      message: isActive
        ? t('detail.pauseMessage', { name: subscription.name })
        : t('detail.activateMessage', { name: subscription.name }),
      confirmText: isActive ? t('detail.pause') : t('detail.activate'),
      cancelText: t('common:actions.cancel'),
      loadingText: t('detail.statusUpdating'),
      successText: isActive
        ? t('detail.pausedSuccess')
        : t('detail.activatedSuccess'),
      errorText: t('detail.actionError'),
      onConfirm: async () => {
        setBusy('status');
        try {
          const result = await updateSubscription(id, { status: nextStatus });
          if (result.error) throw new Error(result.error);
        } finally {
          setBusy(null);
        }
      },
    });
  }, [id, subscription, t, updateSubscription]);

  const handleDelete = useCallback(() => {
    if (!id || !subscription) return;

    appAlert.confirm({
      title: t('detail.deleteTitle'),
      message: t('detail.deleteMessage', { name: subscription.name }),
      confirmText: t('detail.deleteConfirm'),
      cancelText: t('common:actions.cancel'),
      destructive: true,
      loadingText: t('detail.deleting'),
      successText: t('detail.deleteSuccess'),
      errorText: t('detail.deleteError'),
      onConfirm: async () => {
        setBusy('delete');
        try {
          const result = await deleteSubscription(id);
          if (result.error) throw new Error(result.error);
        } finally {
          setBusy(null);
        }
      },
      onSuccess: () => router.back(),
    });
  }, [deleteSubscription, id, subscription, t]);

  const handleRestore = useCallback(() => {
    if (!id || !subscription) return;

    appAlert.confirm({
      title: t('detail.restoreTitle'),
      message: t('detail.restoreMessage', { name: subscription.name }),
      confirmText: t('detail.restore'),
      cancelText: t('common:actions.cancel'),
      loadingText: t('detail.restoring'),
      successText: t('detail.restoreSuccess'),
      errorText: t('detail.actionError'),
      onConfirm: async () => {
        setBusy('restore');
        try {
          const result = await restoreSubscription(id);
          if (result.error) throw new Error(result.error);
        } finally {
          setBusy(null);
        }
      },
    });
  }, [id, restoreSubscription, subscription, t]);

  if (id && !subscription && !loaded) {
    return (
      <LayoutAuthenticated>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common:actions.back')}
          >
            <Feather name="arrow-left" size={19} color="#0f172a" />
          </TouchableOpacity>
          <TextMalet accessibilityRole="header" style={styles.headerTitle}>
            {t('detail.title')}
          </TextMalet>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.center}>
          {loading ? (
            <ActivityIndicator size="small" color="#0f172a" />
          ) : (
            <View style={styles.notFoundIcon}>
              <Feather name="wifi-off" size={24} color="#52525b" />
            </View>
          )}
          <TextMalet style={styles.centerText}>
            {loading
              ? t('common:states.loading')
              : storeError ?? t('list.errorLoading')}
          </TextMalet>
          {!loading && (
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => void loadSubscriptions({ refresh: true })}
              accessibilityRole="button"
              accessibilityLabel={t('list.retry')}
            >
              <TextMalet style={styles.secondaryButtonText}>
                {t('list.retry')}
              </TextMalet>
            </TouchableOpacity>
          )}
        </View>
      </LayoutAuthenticated>
    );
  }

  if (!subscription) {
    return (
      <LayoutAuthenticated>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common:actions.back')}
          >
            <Feather name="arrow-left" size={19} color="#0f172a" />
          </TouchableOpacity>
          <TextMalet accessibilityRole="header" style={styles.headerTitle}>
            {t('detail.title')}
          </TextMalet>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.center}>
          <View style={styles.notFoundIcon}>
            <Feather name="search" size={24} color="#52525b" />
          </View>
          <TextMalet style={styles.notFoundTitle}>{t('detail.notFound')}</TextMalet>
          <TextMalet style={styles.centerText}>{t('detail.notFoundHint')}</TextMalet>
        </View>
      </LayoutAuthenticated>
    );
  }

  const category = getCategoryOption(subscription.category);
  const nextCharge = parseDateOnly(subscription.next_charge_date);
  const activation = parseDateOnly(subscription.activation_date);
  const days = daysUntil(subscription.next_charge_date);
  const dueText =
    days === 0
      ? t('list.dueToday')
      : days > 0
        ? t('list.dueIn', { count: days })
        : t('list.overdue', { count: Math.abs(days) });

  return (
    <LayoutAuthenticated>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common:actions.back')}
        >
          <Feather name="arrow-left" size={19} color="#0f172a" />
        </TouchableOpacity>
        <TextMalet accessibilityRole="header" style={styles.headerTitle}>
          {t('detail.title')}
        </TextMalet>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() =>
            router.push({
              pathname: '/subscriptions/form',
              params: { id: subscription.id },
            } as never)
          }
          accessibilityRole="button"
          accessibilityLabel={t('detail.edit')}
        >
          <Feather name="edit-2" size={17} color="#0f172a" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <SubscriptionIcon
            uri={subscription.icon_url}
            category={subscription.category}
            size={64}
          />
          <View style={styles.heroText}>
            <TextMalet style={styles.heroName} numberOfLines={2}>
              {subscription.name}
            </TextMalet>
            <TextMalet style={styles.heroMeta} numberOfLines={1}>
              {t(`category.${category.value}`)}
              {subscription.plan ? ` · ${subscription.plan}` : ''}
            </TextMalet>
            <View style={styles.heroBadge}>
              <SubscriptionStatusBadge status={subscription.status} />
            </View>
          </View>
        </View>

        <View style={styles.amountCard}>
          <TextMalet style={styles.amountLabel}>{t('detail.amountLabel')}</TextMalet>
          <TextMalet style={styles.amountValue}>
            {formatSubscriptionAmount(
              subscription.amount,
              subscription.currency
            )}
          </TextMalet>
          <TextMalet style={styles.amountCycle}>
            {t(cycleLabelKey(subscription.billing_cycle))}
          </TextMalet>
        </View>

        <View style={styles.infoCard}>
          <InfoRow
            label={t('detail.nextChargeLabel')}
            value={`${nextCharge ? formatDate(nextCharge) : '—'} · ${dueText}`}
          />
          <InfoRow
            label={t('detail.activationLabel')}
            value={activation ? formatDate(activation) : '—'}
          />
          <InfoRow
            label={t('detail.billingDayLabel')}
            value={String(subscription.billing_day)}
          />
          <InfoRow
            label={t('detail.autoRenewLabel')}
            value={subscription.auto_renew ? t('detail.yes') : t('detail.no')}
          />
          <InfoRow
            label={t('detail.alertDaysLabel')}
            value={t('detail.daysBefore', {
              count: subscription.alert_days_before,
            })}
          />
          <InfoRow
            label={t('detail.lastChargedLabel')}
            value={
              subscription.last_charged_at
                ? formatDateTime(subscription.last_charged_at)
                : t('detail.never')
            }
          />
          {subscription.notes ? (
            <InfoRow
              label={t('detail.notesLabel')}
              value={subscription.notes}
              multiline
            />
          ) : null}
          <InfoRow
            label={t('detail.createdLabel')}
            value={formatDateTime(subscription.created_at)}
          />
          <InfoRow
            label={t('detail.updatedLabel')}
            value={formatDateTime(subscription.updated_at)}
          />
        </View>

        <View style={styles.actions}>
          {subscription.status !== 'cancelled' && (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleMarkCharged}
              disabled={busy !== null}
              accessibilityRole="button"
              accessibilityLabel={t('detail.markCharged')}
              accessibilityState={{ busy: busy === 'charge', disabled: busy !== null }}
            >
              {busy === 'charge' ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Feather name="check-circle" size={16} color="#ffffff" />
                  <TextMalet style={styles.primaryButtonText}>
                    {t('detail.markCharged')}
                  </TextMalet>
                </>
              )}
            </TouchableOpacity>
          )}

          {subscription.status === 'cancelled' ? (
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={handleRestore}
              disabled={busy !== null}
              accessibilityRole="button"
              accessibilityLabel={t('detail.restore')}
              accessibilityState={{ busy: busy === 'restore', disabled: busy !== null }}
            >
              {busy === 'restore' ? (
                <ActivityIndicator size="small" color="#18181b" />
              ) : (
                <>
                  <Feather name="rotate-ccw" size={15} color="#18181b" />
                  <TextMalet style={styles.secondaryButtonText}>
                    {t('detail.restore')}
                  </TextMalet>
                </>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={handleToggleStatus}
              disabled={busy !== null}
              accessibilityRole="button"
              accessibilityLabel={
                subscription.status === 'active'
                  ? t('detail.pause')
                  : t('detail.activate')
              }
              accessibilityState={{ busy: busy === 'status', disabled: busy !== null }}
            >
              {busy === 'status' ? (
                <ActivityIndicator size="small" color="#18181b" />
              ) : (
                <>
                  <Feather
                    name={subscription.status === 'active' ? 'pause' : 'play'}
                    size={15}
                    color="#18181b"
                  />
                  <TextMalet style={styles.secondaryButtonText}>
                    {subscription.status === 'active'
                      ? t('detail.pause')
                      : t('detail.activate')}
                  </TextMalet>
                </>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.dangerButton}
            onPress={handleDelete}
            disabled={busy !== null}
            accessibilityRole="button"
            accessibilityLabel={t('detail.delete')}
            accessibilityState={{ busy: busy === 'delete', disabled: busy !== null }}
          >
            {busy === 'delete' ? (
              <ActivityIndicator size="small" color="#b91c1c" />
            ) : (
              <>
                <Feather name="trash-2" size={15} color="#b91c1c" />
                <TextMalet style={styles.dangerButtonText}>
                  {t('detail.delete')}
                </TextMalet>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </LayoutAuthenticated>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    marginBottom: 4,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 38,
    height: 38,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
  },
  centerText: {
    fontSize: 13,
    color: '#71717a',
    textAlign: 'center',
  },
  notFoundIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#27272a',
    textAlign: 'center',
  },
  hero: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    paddingVertical: 12,
  },
  heroText: {
    flex: 1,
  },
  heroName: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '700',
    color: '#18181b',
  },
  heroMeta: {
    marginTop: 2,
    fontSize: 12.5,
    color: '#71717a',
  },
  heroBadge: {
    marginTop: 8,
  },
  amountCard: {
    borderRadius: 16,
    backgroundColor: '#fafafa',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  amountLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: '#71717a',
  },
  amountValue: {
    marginTop: 2,
    fontSize: 26,
    fontWeight: '700',
    color: '#111111',
  },
  amountCycle: {
    marginTop: 1,
    fontSize: 12,
    color: '#71717a',
  },
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#ebebed',
  },
  infoRowMultiline: {
    alignItems: 'flex-start',
  },
  infoLabel: {
    flex: 0.95,
    fontSize: 12.5,
    color: '#71717a',
  },
  infoValue: {
    flex: 1.35,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    color: '#27272a',
  },
  infoValueMultiline: {
    textAlign: 'left',
    fontWeight: '400',
    lineHeight: 19,
    color: '#3f3f46',
  },
  actions: {
    gap: 9,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: '#111111',
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d4d4d8',
    backgroundColor: '#ffffff',
  },
  secondaryButtonText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#18181b',
  },
  dangerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: '#fffafa',
  },
  dangerButtonText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#b91c1c',
  },
});
