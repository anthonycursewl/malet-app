import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { formatDate, formatNumber } from '@/shared/i18n/format';
import { DailyPoint } from '@/shared/services/wallet/analytics.service';
import { colors } from '@/shared/theme/colors';

interface MonthBucket {
  key: string;
  total: number;
  count: number;
}

interface HighlightsResult {
  bestDay: DailyPoint;
  bestMonth: MonthBucket;
  average: number;
  total: number;
  activeDays: number;
}

function parseDateKey(dateKey: string): Date | null {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return null;

  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDayLabel(dateKey: string): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  return formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;

  const date = new Date(year, month - 1, 1);
  const label = formatDate(date, { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function formatCompactAmount(value: number): string {
  const safe = Number.isFinite(value) ? Math.abs(value) : 0;
  if (safe >= 1_000_000) return `$${formatNumber(safe / 1_000_000, { maximumFractionDigits: 1 })}M`;
  if (safe >= 1_000) return `$${formatNumber(safe / 1_000, { maximumFractionDigits: 1 })}K`;
  return `$${formatNumber(safe, { maximumFractionDigits: 0 })}`;
}

function formatFullAmount(value: number): string {
  const safe = Number.isFinite(value) ? Math.abs(value) : 0;
  return `$${formatNumber(safe, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Calcula los puntos altos con la serie diaria ya cargada por la pantalla.
 *
 * - Mejor día: punto diario con mayor total.
 * - Mejor mes: agrupa los puntos diarios por `YYYY-MM` y toma el mayor.
 * - Promedio: total / días con actividad (el endpoint solo devuelve días
 *   con movimientos), igual que la web.
 */
function computeHighlights(points: DailyPoint[]): HighlightsResult | null {
  if (!points.length) return null;

  const normalized: DailyPoint[] = points.map((point) => ({
    ...point,
    total: Number(point.total) || 0,
    count: Number(point.count) || 0,
  }));

  let bestDay = normalized[0];
  let total = 0;

  const months = new Map<string, MonthBucket>();

  for (const point of normalized) {
    total += point.total;

    if (point.total > bestDay.total) {
      bestDay = point;
    }

    const monthKey = point.date?.slice(0, 7) ?? '';
    if (!monthKey) continue;

    const bucket = months.get(monthKey) ?? { key: monthKey, total: 0, count: 0 };
    bucket.total += point.total;
    bucket.count += point.count;
    months.set(monthKey, bucket);
  }

  let bestMonth: MonthBucket | null = null;
  for (const bucket of months.values()) {
    if (!bestMonth || bucket.total > bestMonth.total) {
      bestMonth = bucket;
    }
  }

  if (!bestMonth) return null;

  return {
    bestDay,
    bestMonth,
    average: total / normalized.length,
    total,
    activeDays: normalized.length,
  };
}

interface HighlightRowProps {
  rank: number;
  kind: string;
  label: string;
  amount: number;
  count: number;
  maxValue: number;
}

function HighlightRow({ rank, kind, label, amount, count, maxValue }: HighlightRowProps) {
  const { t } = useTranslation('analytics');
  const barWidth = Math.max((amount / maxValue) * 100, amount > 0 ? 3 : 0);

  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={t('highlights.accessibility', {
        kind,
        label,
        amount: formatFullAmount(amount),
        count,
      })}
    >
      <View style={styles.rank}>
        <TextMalet style={styles.rankText}>{rank}</TextMalet>
      </View>

      <View style={styles.main}>
        <View style={styles.head}>
          <View style={styles.headLabel}>
            <TextMalet style={styles.kind}>{kind}</TextMalet>
            <TextMalet style={styles.label} numberOfLines={1}>{label}</TextMalet>
          </View>
          <TextMalet style={styles.amount}>{formatCompactAmount(amount)}</TextMalet>
        </View>
        <View style={styles.track}>
          <View style={[styles.bar, { width: `${barWidth}%` }]} />
        </View>
        <TextMalet style={styles.meta}>
          {formatNumber(count, { maximumFractionDigits: 0 })} {t('highlights.movements')}
        </TextMalet>
      </View>
    </View>
  );
}

interface AnalyticsHighlightsProps {
  points: DailyPoint[];
}

export default function AnalyticsHighlights({ points }: AnalyticsHighlightsProps) {
  const { t } = useTranslation('analytics');
  const highlights = useMemo(() => computeHighlights(points), [points]);

  if (!highlights) {
    return (
      <View style={styles.empty}>
        <TextMalet style={styles.emptyText}>
          {t('highlights.empty')}
        </TextMalet>
      </View>
    );
  }

  const maxValue = Math.max(highlights.bestDay.total, highlights.bestMonth.total, 1);

  return (
    <View style={styles.wrapper}>
      <View style={styles.list}>
        <HighlightRow
          rank={1}
          kind={t('highlights.bestDay')}
          label={formatDayLabel(highlights.bestDay.date)}
          amount={highlights.bestDay.total}
          count={highlights.bestDay.count}
          maxValue={maxValue}
        />
        <HighlightRow
          rank={2}
          kind={t('highlights.bestMonth')}
          label={formatMonthLabel(highlights.bestMonth.key)}
          amount={highlights.bestMonth.total}
          count={highlights.bestMonth.count}
          maxValue={maxValue}
        />
      </View>

      <View style={styles.footer}>
        <TextMalet style={styles.footerLabel}>{t('highlights.average')}</TextMalet>
        <TextMalet style={styles.footerValue}>{formatFullAmount(highlights.average)}</TextMalet>
        <TextMalet style={styles.footerMeta}>
          {t('highlights.totalMeta', {
            total: formatFullAmount(highlights.total),
            count: highlights.activeDays,
            unit: t('highlights.activeDay', { count: highlights.activeDays }),
          })}
        </TextMalet>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 10,
  },
  list: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  rank: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.06)',
    marginTop: 1,
  },
  rankText: {
    fontSize: 9,
    fontWeight: '700',
    color: 'rgba(0,0,0,0.5)',
  },
  main: {
    flex: 1,
    gap: 4,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  headLabel: {
    flex: 1,
    minWidth: 0,
  },
  kind: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: 'rgba(0,0,0,0.4)',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
  },
  amount: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.05)',
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  meta: {
    fontSize: 10,
    color: 'rgba(0,0,0,0.4)',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.08)',
    borderStyle: 'dashed',
    gap: 2,
  },
  footerLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: 'rgba(0,0,0,0.4)',
  },
  footerValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  footerMeta: {
    fontSize: 10,
    color: 'rgba(0,0,0,0.42)',
  },
  empty: {
    paddingVertical: 20,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    borderStyle: 'dashed',
    borderRadius: 12,
  },
  emptyText: {
    fontSize: 12,
    color: 'rgba(0,0,0,0.4)',
    textAlign: 'center',
  },
});
