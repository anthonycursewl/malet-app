import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { formatNumber, formatPercent } from '@/shared/i18n/format';
import { AnalyticsSummary } from '@/shared/services/wallet/analytics.service';
import { colors } from '@/shared/theme/colors';

const TYPE_ORDER = [
  { type: 'expense', labelKey: 'expenses', color: 'rgba(0,0,0,0.55)' },
  { type: 'saving', labelKey: 'income', color: 'rgba(0,0,0,0.88)' },
  { type: 'pending_payment', labelKey: 'pending', color: 'rgba(0,0,0,0.3)' },
] as const;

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

interface TypeBreakdownProps {
  summary: AnalyticsSummary;
}

/**
 * Distribución por tipo del período del resumen (mes seleccionado).
 * Reutiliza `summary.by_type`; no dispara peticiones propias.
 */
export default function TypeBreakdown({ summary }: TypeBreakdownProps) {
  const { t } = useTranslation('analytics');
  const { rows, grandTotal } = useMemo(() => {
    const byType = Array.isArray(summary.by_type) ? summary.by_type : [];
    const nextRows = TYPE_ORDER.map((item) => {
      const match = byType.find((entry) => entry.type === item.type);
      return {
        ...item,
        label: t(`types.${item.labelKey}`),
        total: Number(match?.total) || 0,
        count: Number(match?.count) || 0,
      };
    });

    return {
      rows: nextRows,
      grandTotal: nextRows.reduce((sum, row) => sum + row.total, 0),
    };
  }, [summary.by_type, t]);

  if (grandTotal === 0) {
    return (
      <View style={styles.empty}>
        <TextMalet style={styles.emptyText}>
          {t('types.empty')}
        </TextMalet>
      </View>
    );
  }

  const maxTotal = Math.max(...rows.map((row) => row.total), 1);

  return (
    <View style={styles.container}>
      {rows.map((row) => {
        const percentage = grandTotal > 0 ? (row.total / grandTotal) * 100 : 0;
        const barWidth = Math.max((row.total / maxTotal) * 100, row.total > 0 ? 4 : 0);

        return (
          <View
            key={row.type}
            style={styles.row}
            accessible
            accessibilityLabel={t('types.accessibility', {
              label: row.label,
              amount: formatFullAmount(row.total),
              count: row.count,
              percent: Math.round(percentage),
            })}
          >
            <View style={styles.rowHeader}>
              <TextMalet style={styles.label}>{row.label}</TextMalet>
              <TextMalet style={styles.amount}>{formatCompactAmount(row.total)}</TextMalet>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.bar,
                  { width: `${barWidth}%`, backgroundColor: row.color },
                ]}
              />
            </View>
            <TextMalet style={styles.meta}>
              {t('types.meta', {
                count: row.count,
                percent: formatPercent(percentage / 100, { maximumFractionDigits: 0 }),
              })}
            </TextMalet>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  row: {
    gap: 5,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
  },
  amount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.05)',
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: 999,
  },
  meta: {
    fontSize: 11,
    color: 'rgba(0,0,0,0.42)',
    fontVariant: ['tabular-nums'],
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
