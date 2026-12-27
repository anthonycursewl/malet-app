import LayoutAuthenticated from '@/components/Layout/LayoutAuthenticated';
import { SkeletonBlock, SkeletonShimmer } from '@/components/cuaderno/Skeletons';
import SubscriptionCalendar from '@/components/subscriptions/SubscriptionCalendar';
import SubscriptionIcon from '@/components/subscriptions/SubscriptionIcon';
import SubscriptionStatusBadge from '@/components/subscriptions/SubscriptionStatusBadge';
import SubscriptionSummaryCard from '@/components/subscriptions/SubscriptionSummaryCard';
import TextMalet from '@/components/TextMalet/TextMalet';
import {
  Subscription,
  SubscriptionStatusFilter,
  UpcomingSubscription,
  cycleLabelKey,
  daysUntil,
  getCategoryOption,
  isAlertDue,
  formatSubscriptionAmount,
  parseDateOnly,
} from '@/shared/entities/Subscription';
import { formatDate } from '@/shared/i18n/format';
import { useSubscriptionsStore } from '@/shared/stores/useSubscriptionsStore';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

const FILTERS: SubscriptionStatusFilter[] = [
  'all',
  'active',
  'paused',
  'cancelled',
];

function UpcomingRow({
  item,
  onPress,
}: {
  item: UpcomingSubscription;
  onPress: () => void;
}) {
  const { t } = useTranslation('subscriptions');
  const days = Number.isFinite(item.days_until)
    ? item.days_until
    : daysUntil(item.next_charge_date);
  const date = parseDateOnly(item.next_charge_date);

  return (
    <TouchableOpacity
      style={styles.upcomingRow}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={t('list.open', { name: item.name })}
    >
      <SubscriptionIcon uri={item.icon_url} category={item.category} size={30} />
      <View style={styles.upcomingTextWrap}>
        <TextMalet style={styles.upcomingName} numberOfLines={1}>
          {item.name}
        </TextMalet>
        <TextMalet style={styles.upcomingDate} numberOfLines={1}>
          {date ? formatDate(date) : '—'}
        </TextMalet>
      </View>
      <TextMalet style={styles.upcomingDays}>
        {days <= 0
          ? t('list.upcomingToday')
          : t('list.upcomingIn', { count: days })}
      </TextMalet>
    </TouchableOpacity>
  );
}

function SubscriptionCard({
  item,
  onPress,
}: {
  item: Subscription;
  onPress: () => void;
}) {
  const { t } = useTranslation('subscriptions');
  const date = parseDateOnly(item.next_charge_date);
  const category = getCategoryOption(item.category);
  const alertDue = isAlertDue(item);
  const dueDays = daysUntil(item.next_charge_date);
  const due =
    dueDays === 0
      ? t('list.dueToday')
      : dueDays > 0
        ? t('list.dueIn', { count: dueDays })
        : t('list.overdue', { count: Math.abs(dueDays) });

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={t('list.open', { name: item.name })}
    >
      <View style={styles.cardHeader}>
        <SubscriptionIcon uri={item.icon_url} category={item.category} size={44} />
        <View style={styles.cardInfo}>
          <View style={styles.cardNameRow}>
            <TextMalet style={styles.cardName} numberOfLines={1}>
              {item.name}
            </TextMalet>
            {item.status !== 'active' && (
              <SubscriptionStatusBadge status={item.status} />
            )}
          </View>
          <TextMalet style={styles.cardMeta} numberOfLines={1}>
            {t(`category.${category.value}`)}
            {item.plan ? ` · ${item.plan}` : ''}
          </TextMalet>
        </View>
        <View style={styles.amountWrap}>
          <TextMalet style={styles.amount} numberOfLines={1}>
            {formatSubscriptionAmount(item.amount, item.currency)}
          </TextMalet>
          <TextMalet style={styles.cycle} numberOfLines={1}>
            {t(cycleLabelKey(item.billing_cycle))}
          </TextMalet>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <View style={styles.dateRow}>
          <Feather name="calendar" size={13} color="#71717a" />
          <TextMalet style={styles.dateText} numberOfLines={1}>
            {t('list.nextCharge')}: {date ? formatDate(date) : '—'} ·{' '}
            {due}
          </TextMalet>
        </View>
        {alertDue && (
          <View style={styles.alertBadge}>
            <Feather name="bell" size={11} color="#ffffff" />
            <TextMalet style={styles.alertBadgeText} numberOfLines={1}>
              {t('list.alertBadge')}
            </TextMalet>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

function SubscriptionsInitialSkeleton() {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <SkeletonShimmer style={styles.skeletonStack}>
        <SkeletonBlock h={118} r={18} />
        <SkeletonBlock h={292} r={18} />
        <SkeletonBlock h={108} r={18} />
        <View style={styles.skeletonChips}>
          {[34, 52, 58, 68].map((width) => (
            <SkeletonBlock key={width} w={width} h={28} r={999} />
          ))}
        </View>
        {[0, 1, 2].map((index) => (
          <SkeletonBlock key={index} h={96} r={16} />
        ))}
      </SkeletonShimmer>
    </ScrollView>
  );
}

export default function SubscriptionsScreen() {
  const { t } = useTranslation('subscriptions');
  const subscriptions = useSubscriptionsStore((state) => state.subscriptions);
  const summary = useSubscriptionsStore((state) => state.summary);
  const upcoming = useSubscriptionsStore((state) => state.upcoming);
  const summaryLoading = useSubscriptionsStore((state) => state.summaryLoading);
  const loaded = useSubscriptionsStore((state) => state.loaded);
  const error = useSubscriptionsStore((state) => state.error);
  const summaryError = useSubscriptionsStore((state) => state.summaryError);
  const loadSubscriptions = useSubscriptionsStore(
    (state) => state.loadSubscriptions
  );
  const loadSummary = useSubscriptionsStore((state) => state.loadSummary);
  const loadUpcoming = useSubscriptionsStore((state) => state.loadUpcoming);
  const refresh = useSubscriptionsStore((state) => state.refresh);
  const upcomingDays = useSubscriptionsStore((state) => state.upcomingDays);

  const [filter, setFilter] = useState<SubscriptionStatusFilter>('all');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    // Las tres acciones deduplican peticiones dentro del store.
    void loadSubscriptions();
    void loadSummary();
    void loadUpcoming();
  }, [loadSubscriptions, loadSummary, loadUpcoming]);

  const counts = useMemo(() => {
    const base: Record<SubscriptionStatusFilter, number> = {
      all: subscriptions.length,
      active: 0,
      paused: 0,
      cancelled: 0,
    };
    for (const item of subscriptions) {
      base[item.status] += 1;
    }
    return base;
  }, [subscriptions]);

  const visible = useMemo(
    () =>
      filter === 'all'
        ? subscriptions
        : subscriptions.filter((item) => item.status === filter),
    [filter, subscriptions]
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  const openDetail = useCallback((id: string) => {
    router.push(`/subscriptions/${id}` as never);
  }, []);

  const showError = Boolean(error) && subscriptions.length === 0;
  const showInitialLoading = !loaded && !error;

  return (
    <LayoutAuthenticated>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common:actions.back')}
          >
            <Feather name="arrow-left" size={19} color="#0f172a" />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <TextMalet accessibilityRole="header" style={styles.title}>
              {t('list.title')}
            </TextMalet>
            {loaded && (
              <TextMalet style={styles.subtitle}>
                {t('list.count', { count: subscriptions.length })}
              </TextMalet>
            )}
          </View>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.push('/subscriptions/form' as never)}
            accessibilityRole="button"
            accessibilityLabel={t('list.add')}
          >
            <Feather name="plus" size={20} color="#0f172a" />
          </TouchableOpacity>
        </View>

        {showInitialLoading ? (
          <SubscriptionsInitialSkeleton />
        ) : (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor="#0f172a"
                colors={['#0f172a']}
              />
            }
          >
            {showError ? (
              <View style={styles.errorCard}>
                <Feather name="wifi-off" size={20} color="#52525b" />
                <TextMalet style={styles.errorText}>{t('list.errorLoading')}</TextMalet>
                <TouchableOpacity
                  style={styles.retryButton}
                  onPress={() => void loadSubscriptions({ refresh: true })}
                  accessibilityRole="button"
                  accessibilityLabel={t('list.retry')}
                >
                  <TextMalet style={styles.retryText}>{t('list.retry')}</TextMalet>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <SubscriptionSummaryCard
                  summary={summary}
                  loading={summaryLoading}
                  error={Boolean(summaryError)}
                  onRetry={() => void loadSummary({ refresh: true })}
                />

                <SubscriptionCalendar
                  subscriptions={subscriptions}
                  loading={!loaded}
                />

                {upcoming.length > 0 && (
                  <View style={styles.upcomingCard}>
                    <View style={styles.upcomingHeader}>
                      <View style={styles.upcomingHeaderText}>
                        <TextMalet style={styles.upcomingTitle}>
                          {t('list.upcomingTitle')}
                        </TextMalet>
                        <TextMalet style={styles.upcomingSubtitle}>
                          {t('list.upcomingSubtitle', {
                            days: upcomingDays,
                          })}
                        </TextMalet>
                      </View>
                      <Feather name="bell" size={16} color="#3f3f46" />
                    </View>
                    {upcoming.map((item) => (
                      <UpcomingRow
                        key={item.id}
                        item={item}
                        onPress={() => openDetail(item.id)}
                      />
                    ))}
                  </View>
                )}

                <View style={styles.filters}>
                  {FILTERS.map((value) => {
                    const active = filter === value;
                    return (
                      <TouchableOpacity
                        key={value}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setFilter(value)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={t(`list.filter.${value}`)}
                      >
                        <TextMalet
                          style={[styles.chipText, active && styles.chipTextActive]}
                        >
                          {t(`list.filter.${value}`)}
                        </TextMalet>
                        <TextMalet
                          style={[
                            styles.chipCount,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {counts[value]}
                        </TextMalet>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {visible.length === 0 ? (
                  <View style={styles.empty}>
                    <View style={styles.emptyIcon}>
                      <Feather name="repeat" size={24} color="#52525b" />
                    </View>
                    <TextMalet style={styles.emptyTitle}>
                      {filter === 'all'
                        ? t('list.emptyTitle')
                        : t('list.emptyFilter')}
                    </TextMalet>
                    {filter === 'all' && (
                      <TextMalet style={styles.emptySubtitle}>
                        {t('list.emptySubtitle')}
                      </TextMalet>
                    )}
                    {filter === 'all' && (
                      <TouchableOpacity
                        style={styles.primaryButton}
                        onPress={() => router.push('/subscriptions/form' as never)}
                        accessibilityRole="button"
                        accessibilityLabel={t('list.add')}
                      >
                        <Feather name="plus" size={15} color="#ffffff" />
                        <TextMalet style={styles.primaryButtonText}>
                          {t('list.add')}
                        </TextMalet>
                      </TouchableOpacity>
                    )}
                  </View>
                ) : (
                  <View style={styles.list}>
                    {visible.map((item) => (
                      <SubscriptionCard
                        key={item.id}
                        item={item}
                        onPress={() => openDetail(item.id)}
                      />
                    ))}
                  </View>
                )}
              </>
            )}
          </ScrollView>
        )}
      </View>
    </LayoutAuthenticated>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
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
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  subtitle: {
    marginTop: 1,
    fontSize: 11.5,
    color: '#71717a',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  skeletonStack: {
    gap: 12,
    paddingTop: 8,
  },
  skeletonChips: {
    flexDirection: 'row',
    gap: 7,
  },
  errorCard: {
    marginTop: 14,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#fafafa',
    alignItems: 'center',
    gap: 8,
  },
  errorText: {
    fontSize: 13,
    color: '#52525b',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 2,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#111111',
  },
  retryText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#ffffff',
  },
  upcomingCard: {
    marginTop: 8,
    marginBottom: 2,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#fafafa',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  upcomingHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  upcomingHeaderText: {
    flex: 1,
  },
  upcomingTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#18181b',
  },
  upcomingSubtitle: {
    marginTop: 1,
    fontSize: 11.5,
    color: '#71717a',
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: '#eeeeef',
  },
  upcomingTextWrap: {
    flex: 1,
  },
  upcomingName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#18181b',
  },
  upcomingDate: {
    marginTop: 1,
    fontSize: 11,
    color: '#71717a',
  },
  upcomingDays: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#3f3f46',
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 12,
    marginBottom: 12,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: '#111111',
    borderColor: '#111111',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#52525b',
  },
  chipCount: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  list: {
    gap: 9,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardInfo: {
    flex: 1,
  },
  cardNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardName: {
    flexShrink: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: '#18181b',
  },
  cardMeta: {
    marginTop: 2,
    fontSize: 11.5,
    color: '#71717a',
  },
  amountWrap: {
    alignItems: 'flex-end',
    maxWidth: 108,
  },
  amount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111111',
  },
  cycle: {
    marginTop: 1,
    fontSize: 10.5,
    color: '#71717a',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 9,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f1f2',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  dateText: {
    flex: 1,
    fontSize: 11.5,
    color: '#52525b',
  },
  alertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: '#111111',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  alertBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#ffffff',
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 44,
    paddingHorizontal: 22,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#27272a',
    textAlign: 'center',
  },
  emptySubtitle: {
    marginTop: 4,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#71717a',
    textAlign: 'center',
  },
  primaryButton: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 999,
    backgroundColor: '#111111',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  primaryButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#ffffff',
  },
});
