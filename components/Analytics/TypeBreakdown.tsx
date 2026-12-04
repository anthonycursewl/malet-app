import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { AnalyticsSummary } from '@/shared/services/wallet/analytics.service';
import { colors } from '@/shared/theme/colors';

const TYPE_ORDER = [
  { type: 'expense', label: 'Egresos', color: 'rgba(0,0,0,0.55)' },
  { type: 'saving', label: 'Ingresos', color: 'rgba(0,0,0,0.88)' },
  { type: 'pending_payment', label: 'Pendientes', color: 'rgba(0,0,0,0.3)' },
] as const;

function formatCompactAmount(value: number): string {
  const safe = Number.isFinite(value) ? Math.abs(value) : 0;
  if (safe >= 1_000_000) return `$${(safe / 1_000_000).toFixed(1)}M`;
  if (safe >= 1_000) return `$${(safe / 1_000).toFixed(1)}K`;
  return `$${safe.toLocaleString('en', { maximumFractionDigits: 0 })}`;
}

function formatFullAmount(value: number): string {
  const safe = Number.isFinite(value) ? Math.abs(value) : 0;
  return `$${safe.toLocaleString('en', {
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
  const { rows, grandTotal } = useMemo(() => {
    const byType = Array.isArray(summary.by_type) ? summary.by_type : [];
    const nextRows = TYPE_ORDER.map((item) => {
      const match = byType.find((entry) => entry.type === item.type);
      return {
        ...item,
        total: Number(match?.total) || 0,
        count: Number(match?.count) || 0,
      };
    });

    return {
      rows: nextRows,
      grandTotal: nextRows.reduce((sum, row) => sum + row.total, 0),
    };
  }, [summary.by_type]);

  if (grandTotal === 0) {
    return (
      <View style={styles.empty}>
        <TextMalet style={styles.emptyText}>
          Sin movimientos por tipo en este período.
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
            accessibilityLabel={`${row.label}: ${formatFullAmount(row.total)} en ${row.count} movimientos, ${percentage.toFixed(0)} por ciento del total`}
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
              {row.count.toLocaleString('en')} mov. · {percentage.toFixed(0)}%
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
