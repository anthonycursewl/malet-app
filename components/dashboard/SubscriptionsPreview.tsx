import { SkeletonBlock, SkeletonShimmer } from '@/components/cuaderno/Skeletons';
import SubscriptionIcon from '@/components/subscriptions/SubscriptionIcon';
import TextMalet from '@/components/TextMalet/TextMalet';
import IconBrandDots from '@/svgs/dashboard/IconBrandDots';
import {
  daysUntil,
  formatSubscriptionAmount,
  parseDateOnly,
} from '@/shared/entities/Subscription';
import { formatDate } from '@/shared/i18n/format';
import { useSubscriptionsStore } from '@/shared/stores/useSubscriptionsStore';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

/**
 * Tarjeta del dashboard para revisar suscripciones activas y próximos cobros.
 * Toda la tarjeta abre el listado completo de suscripciones.
 */
export default function SubscriptionsPreview() {
  const { t } = useTranslation(['dashboard', 'subscriptions']);

  const subscriptions = useSubscriptionsStore((state) => state.subscriptions);
  const upcoming = useSubscriptionsStore((state) => state.upcoming);
  const error = useSubscriptionsStore((state) => state.error);
  const upcomingError = useSubscriptionsStore((state) => state.upcomingError);
  const loaded = useSubscriptionsStore((state) => state.loaded);
  const upcomingLoaded = useSubscriptionsStore((state) => state.upcomingLoaded);
  const upcomingDays = useSubscriptionsStore((state) => state.upcomingDays);
  const loadSubscriptions = useSubscriptionsStore(
    (state) => state.loadSubscriptions
  );
  const loadUpcoming = useSubscriptionsStore((state) => state.loadUpcoming);

  useEffect(() => {
    void loadSubscriptions();
    void loadUpcoming();
  }, [loadSubscriptions, loadUpcoming]);

  const active = useMemo(
    () => subscriptions.filter((item) => item.status === 'active'),
    [subscriptions]
  );

  // Skeleton hasta que ambas consultas resuelvan o fallen, no solo mientras
  // `loading` está activo: evita un parpadeo de estado vacío en el primer render.
  const initialLoading =
    (!loaded && !error) || (!upcomingLoaded && !upcomingError);

  if (initialLoading) {
    return <SubscriptionsPreviewSkeleton />;
  }

  const preview = upcoming.slice(0, 3);

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push('/subscriptions' as never)}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={t('subscriptions.open')}
      accessibilityHint={t('subscriptions.openHint')}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.iconWrap}>
            <IconBrandDots width={18} height={18} color="#3f3f46" />
          </View>
          <View style={styles.titleText}>
            <TextMalet style={styles.title}>{t('subscriptions.title')}</TextMalet>
            <TextMalet style={styles.subtitle}>
              {t('subscriptions.subtitle')}
            </TextMalet>
          </View>
        </View>
        <Feather name="chevron-right" size={16} color="#a1a1aa" />
      </View>

      <View style={styles.metrics}>
        <View style={styles.metric}>
          <TextMalet style={styles.metricValue}>{active.length}</TextMalet>
          <TextMalet style={styles.metricLabel}>
            {t('subscriptions.active')}
          </TextMalet>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metric}>
          <TextMalet style={styles.metricValue}>{upcoming.length}</TextMalet>
          <TextMalet style={styles.metricLabel}>
            {t('subscriptions.upcoming')}
          </TextMalet>
        </View>
        <TextMalet style={styles.range}>
          {t('subscriptions.range', { days: upcomingDays })}
        </TextMalet>
      </View>

      <View style={styles.list}>
        {preview.length > 0 ? (
          preview.map((item) => {
            const date = parseDateOnly(item.next_charge_date);
            const days = Number.isFinite(item.days_until)
              ? item.days_until
              : daysUntil(item.next_charge_date);
            const due =
              days <= 0
                ? t('subscriptions:list.upcomingToday')
                : t('subscriptions:list.upcomingIn', { count: days });

            return (
              <View key={item.id} style={styles.row}>
                <SubscriptionIcon
                  uri={item.icon_url}
                  category={item.category}
                  size={24}
                />
                <View style={styles.rowMain}>
                  <TextMalet style={styles.rowName} numberOfLines={1}>
                    {item.name}
                  </TextMalet>
                  <TextMalet style={styles.rowMeta} numberOfLines={1}>
                    {date ? formatDate(date) : '—'} ·{' '}
                    {formatSubscriptionAmount(item.amount, item.currency)}
                  </TextMalet>
                </View>
                <TextMalet style={styles.rowDays}>{due}</TextMalet>
              </View>
            );
          })
        ) : (
          <TextMalet style={styles.empty}>
            {t('subscriptions.empty')}
          </TextMalet>
        )}
      </View>

      {upcoming.length > preview.length && (
        <TextMalet style={styles.more}>
          {t('subscriptions.more', { count: upcoming.length - preview.length })}
        </TextMalet>
      )}
    </TouchableOpacity>
  );
}

function SubscriptionsPreviewSkeleton() {
  return (
    <View style={styles.card} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SkeletonShimmer style={styles.skeletonBody}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <SkeletonBlock w={30} h={30} r={9} />
            <View style={styles.skeletonTitle}>
              <SkeletonBlock w={126} h={12} r={5} />
              <SkeletonBlock w={172} h={9} r={4} style={styles.skeletonLine} />
            </View>
          </View>
          <SkeletonBlock w={16} h={16} r={4} />
        </View>

        <View style={styles.metrics}>
          <View style={styles.metric}>
            <SkeletonBlock w={28} h={22} r={5} />
            <SkeletonBlock w={46} h={8} r={4} style={styles.skeletonLabel} />
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metric}>
            <SkeletonBlock w={28} h={22} r={5} />
            <SkeletonBlock w={62} h={8} r={4} style={styles.skeletonLabel} />
          </View>
        </View>

        <View style={styles.list}>
          {[0, 1, 2].map((index) => (
            <View key={index} style={styles.row}>
              <SkeletonBlock w={24} h={24} r={7} />
              <View style={styles.rowMain}>
                <SkeletonBlock w={112} h={11} r={4} />
                <SkeletonBlock
                  w={154}
                  h={9}
                  r={4}
                  style={styles.skeletonLine}
                />
              </View>
              <SkeletonBlock w={48} h={10} r={4} />
            </View>
          ))}
        </View>
      </SkeletonShimmer>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 14,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minWidth: 0,
  },
  iconWrap: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#18181b',
  },
  subtitle: {
    marginTop: 1,
    fontSize: 11.5,
    color: '#71717a',
  },
  metrics: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  metric: {
    alignItems: 'flex-start',
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.6,
    lineHeight: 25,
    color: '#111111',
  },
  metricLabel: {
    marginTop: 1,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: '#71717a',
  },
  metricDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#eeeeef',
    marginBottom: 2,
  },
  range: {
    flex: 1,
    marginBottom: 3,
    textAlign: 'right',
    fontSize: 10.5,
    color: '#a1a1aa',
  },
  list: {
    gap: 7,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#f1f1f2',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#18181b',
  },
  rowMeta: {
    marginTop: 1,
    fontSize: 10.5,
    color: '#71717a',
  },
  rowDays: {
    flexShrink: 0,
    fontSize: 10.5,
    fontWeight: '600',
    color: '#3f3f46',
  },
  empty: {
    paddingVertical: 3,
    fontSize: 11.5,
    color: '#71717a',
  },
  more: {
    marginTop: -3,
    fontSize: 10.5,
    color: '#71717a',
  },
  skeletonBody: {
    gap: 12,
  },
  skeletonTitle: {
    flex: 1,
    gap: 6,
  },
  skeletonLine: {
    marginTop: 6,
  },
  skeletonLabel: {
    marginTop: 5,
  },
});
