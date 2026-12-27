import { SkeletonBlock, SkeletonShimmer } from '@/components/cuaderno/Skeletons';
import SubscriptionIcon from '@/components/subscriptions/SubscriptionIcon';
import TextMalet from '@/components/TextMalet/TextMalet';
import {
  Subscription,
  formatSubscriptionAmount,
  toDateOnly,
} from '@/shared/entities/Subscription';
import { billingDatesInMonth } from '@/shared/entities/subscriptionSchedule';
import { formatDate } from '@/shared/i18n/format';
import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

const MAX_LOGOS_PER_DAY = 2;
const ICON_SIZE = 15;

interface SubscriptionCalendarProps {
  subscriptions: Subscription[];
  loading?: boolean;
}

/** Calendario mensual minimalista con los logos en los días de cobro. */
export default function SubscriptionCalendar({
  subscriptions,
  loading = false,
}: SubscriptionCalendarProps) {
  const { t } = useTranslation('subscriptions');

  const [view, setView] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const weekdayLabels = Array.from({ length: 7 }, (_, index) =>
    formatDate(new Date(2024, 0, 1 + index), { weekday: 'short' })
  );

  const byDay = useMemo(() => {
    const map = new Map<string, Subscription[]>();

    for (const subscription of subscriptions) {
      if (subscription.status !== 'active') continue;

      const dates = billingDatesInMonth(
        subscription,
        view.year,
        view.month
      );
      for (const dateKey of dates) {
        const existing = map.get(dateKey);
        if (existing) existing.push(subscription);
        else map.set(dateKey, [subscription]);
      }
    }

    return map;
  }, [subscriptions, view.month, view.year]);

  const activeCount = useMemo(
    () =>
      subscriptions.filter((subscription) => subscription.status === 'active')
        .length,
    [subscriptions]
  );

  const firstWeekday = (new Date(view.year, view.month, 1).getDay() + 6) % 7;
  const totalDays = new Date(view.year, view.month + 1, 0).getDate();
  const totalCells = Math.ceil((firstWeekday + totalDays) / 7) * 7;
  const weeks = Array.from({ length: totalCells / 7 }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) => {
      const day = weekIndex * 7 + dayIndex - firstWeekday + 1;
      return day >= 1 && day <= totalDays ? day : null;
    })
  );

  const todayKey = toDateOnly(new Date());
  const rawMonthLabel = formatDate(new Date(view.year, view.month, 1), {
    month: 'long',
    year: 'numeric',
  });
  const monthLabel = rawMonthLabel
    ? rawMonthLabel.charAt(0).toUpperCase() + rawMonthLabel.slice(1)
    : '';

  const shiftMonth = (delta: number) => {
    setView((current) => {
      const next = new Date(current.year, current.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const goToToday = () => {
    const now = new Date();
    setView({ year: now.getFullYear(), month: now.getMonth() });
  };

  return (
    <View style={styles.card} accessibilityLabel={t('calendar.title')}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <TextMalet style={styles.kicker}>{t('calendar.kicker')}</TextMalet>
          <TextMalet style={styles.month} accessibilityRole="header">
            {monthLabel}
          </TextMalet>
        </View>

        <View style={styles.nav}>
          <TouchableOpacity
            style={styles.navButton}
            onPress={() => shiftMonth(-1)}
            accessibilityRole="button"
            accessibilityLabel={t('calendar.prev')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name="chevron-left" size={16} color="#3f3f46" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.todayButton}
            onPress={goToToday}
            accessibilityRole="button"
            accessibilityLabel={t('calendar.today')}
          >
            <TextMalet style={styles.todayText}>
              {t('calendar.today')}
            </TextMalet>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.navButton}
            onPress={() => shiftMonth(1)}
            accessibilityRole="button"
            accessibilityLabel={t('calendar.next')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name="chevron-right" size={16} color="#3f3f46" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.weekdays} accessibilityElementsHidden>
        {weekdayLabels.map((weekday, index) => (
          <TextMalet
            key={`${weekday}-${index}`}
            style={styles.weekday}
            numberOfLines={1}
          >
            {weekday}
          </TextMalet>
        ))}
      </View>

      {loading ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <SkeletonShimmer style={styles.skeletonGrid}>
            {Array.from({ length: 5 }, (_, rowIndex) => (
              <View key={rowIndex} style={styles.weekRow}>
                {Array.from({ length: 7 }, (__, cellIndex) => (
                  <View key={cellIndex} style={styles.skeletonCell}>
                    <SkeletonBlock h={45} r={7} />
                  </View>
                ))}
              </View>
            ))}
          </SkeletonShimmer>
        </View>
      ) : (
        <View style={styles.grid}>
          {weeks.map((week, weekIndex) => (
            <View key={weekIndex} style={styles.weekRow}>
              {week.map((day, dayIndex) => {
                if (day === null) {
                  return (
                    <View
                      key={`blank-${weekIndex}-${dayIndex}`}
                      style={[styles.cell, styles.cellBlank]}
                      importantForAccessibility="no-hide-descendants"
                    />
                  );
                }

                const date = new Date(view.year, view.month, day);
                const dateKey = toDateOnly(date);
                const items = byDay.get(dateKey) ?? [];
                const isToday = dateKey === todayKey;
                const names = items
                  .map(
                    (item) =>
                      `${item.name} (${formatSubscriptionAmount(
                        Number.isFinite(item.amount) ? item.amount : 0,
                        item.currency || 'USD'
                      )})`
                  )
                  .join(', ');
                const dateLabel = formatDate(date, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                });
                const visible = items.slice(0, MAX_LOGOS_PER_DAY);
                const overflow = items.length - visible.length;

                return (
                  <View
                    key={dateKey}
                    accessible
                    accessibilityLabel={
                      items.length > 0
                        ? t('calendar.dayChargesAria', {
                            date: dateLabel,
                            names,
                          })
                        : dateLabel
                    }
                    style={[
                      styles.cell,
                      items.length > 0 && styles.cellCharge,
                      isToday && styles.cellToday,
                    ]}
                  >
                    <TextMalet style={[styles.day, isToday && styles.dayToday]}>
                      {day}
                    </TextMalet>

                    {visible.length > 0 && (
                      <View style={styles.logos}>
                        {visible.map((subscription) => (
                          <View key={subscription.id} style={styles.logo}>
                            <SubscriptionIcon
                              uri={subscription.icon_url}
                              category={subscription.category}
                              size={ICON_SIZE}
                            />
                          </View>
                        ))}
                        {overflow > 0 && (
                          <TextMalet style={styles.more}>+{overflow}</TextMalet>
                        )}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      )}

      {!loading && activeCount === 0 && (
        <TextMalet style={styles.empty}>{t('calendar.empty')}</TextMalet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heading: {
    flex: 1,
    minWidth: 0,
  },
  kicker: {
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: '#a1a1aa',
  },
  month: {
    marginTop: 1,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#18181b',
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  navButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayButton: {
    height: 30,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: '#3f3f46',
  },
  weekdays: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 10,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#eeeeef',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: '#a1a1aa',
  },
  grid: {
    marginTop: 6,
    gap: 4,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 3,
  },
  cell: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 3,
    paddingVertical: 4,
  },
  cellBlank: {
    backgroundColor: '#fafafa',
  },
  cellCharge: {
    borderColor: '#d4d4d8',
    backgroundColor: '#f4f4f5',
  },
  cellToday: {
    borderColor: '#111111',
  },
  day: {
    fontSize: 9.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    lineHeight: 11,
    color: '#71717a',
  },
  dayToday: {
    fontWeight: '800',
    color: '#111111',
  },
  logos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 2,
    marginTop: 3,
  },
  logo: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  more: {
    fontSize: 8.5,
    fontWeight: '700',
    lineHeight: 10,
    color: '#52525b',
  },
  empty: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    color: '#71717a',
  },
  skeletonGrid: {
    marginTop: 6,
    gap: 4,
  },
  skeletonCell: {
    flex: 1,
    minWidth: 0,
  },
});
