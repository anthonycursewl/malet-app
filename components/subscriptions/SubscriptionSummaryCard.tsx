import { Feather } from '@expo/vector-icons';
import { SkeletonBlock, SkeletonShimmer } from '@/components/cuaderno/Skeletons';
import TextMalet from '@/components/TextMalet/TextMalet';
import {
  SubscriptionCurrencyTotal,
  SubscriptionSummary,
  formatSubscriptionAmount,
} from '@/shared/entities/Subscription';
import { formatNumber } from '@/shared/i18n/format';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface SubscriptionSummaryCardProps {
  summary: SubscriptionSummary | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}

function CurrencyAmounts({ totals }: { totals: SubscriptionCurrencyTotal[] }) {
  if (totals.length === 0) {
    return <TextMalet style={styles.emptyValue}>—</TextMalet>;
  }

  return (
    <View style={styles.amounts}>
      {totals.map((total, index) => (
        <TextMalet
          key={total.currency}
          style={[styles.amount, index > 0 && styles.amountSecondary]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {formatSubscriptionAmount(
            Number.isFinite(total.amount) ? total.amount : 0,
            total.currency || 'USD'
          )}
        </TextMalet>
      ))}
    </View>
  );
}

/** Resumen precomputado por el backend: gasto mensual/anual y conteos. */
export default function SubscriptionSummaryCard({
  summary,
  loading,
  error,
  onRetry,
}: SubscriptionSummaryCardProps) {
  const { t } = useTranslation('subscriptions');

  if (error && !summary) {
    return (
      <View style={styles.errorCard}>
        <View style={styles.errorTextRow}>
          <Feather name="alert-circle" size={15} color="#71717a" />
          <TextMalet style={styles.errorText}>{t('summary.error')}</TextMalet>
        </View>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel={t('list.retry')}
        >
          <TextMalet style={styles.retryText}>{t('list.retry')}</TextMalet>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading && !summary) {
    return (
      <View
        style={styles.card}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <SkeletonShimmer style={styles.skeletonBody}>
          <View style={styles.metricsRow}>
            {[0, 1].map((index) => (
              <View key={index} style={styles.metric}>
                <SkeletonBlock w={62} h={8} r={4} />
                <SkeletonBlock
                  w={index === 0 ? 94 : 100}
                  h={18}
                  r={5}
                  style={styles.skeletonValue}
                />
              </View>
            ))}
          </View>
          <View style={styles.counts}>
            <SkeletonBlock w={86} h={10} r={5} />
            <SkeletonBlock w={66} h={10} r={5} />
          </View>
        </SkeletonShimmer>
      </View>
    );
  }

  if (!summary) return null;

  return (
    <View style={styles.card}>
      <View style={styles.metricsRow}>
        <View style={styles.metric}>
          <TextMalet style={styles.label}>{t('summary.monthly')}</TextMalet>
          <CurrencyAmounts totals={summary.monthly} />
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metric}>
          <TextMalet style={styles.label}>{t('summary.yearly')}</TextMalet>
          <CurrencyAmounts totals={summary.yearly} />
        </View>
      </View>

      <View style={styles.counts}>
        <View style={styles.countItem}>
          <TextMalet style={styles.countValue}>
            {formatNumber(summary.counts.active)}
          </TextMalet>
          <TextMalet style={styles.countLabel}>{t('summary.active')}</TextMalet>
        </View>
        <View style={styles.countItem}>
          <TextMalet style={styles.countValue}>
            {formatNumber(summary.counts.all)}
          </TextMalet>
          <TextMalet style={styles.countLabel}>{t('summary.total')}</TextMalet>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#fafafa',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  metric: {
    flex: 1,
    minWidth: 0,
  },
  metricDivider: {
    width: 1,
    marginHorizontal: 12,
    backgroundColor: '#e4e4e7',
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: '#71717a',
  },
  amounts: {
    marginTop: 3,
    gap: 1,
  },
  amount: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 22,
    color: '#111111',
  },
  amountSecondary: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: -0.1,
    lineHeight: 15,
    color: '#71717a',
  },
  emptyValue: {
    marginTop: 3,
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 22,
    color: '#a1a1aa',
  },
  counts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#eeeeef',
  },
  countItem: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  countValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#18181b',
  },
  countLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#71717a',
  },
  errorCard: {
    marginTop: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderLeftWidth: 3,
    borderLeftColor: '#111111',
    backgroundColor: '#fafafa',
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorTextRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#52525b',
  },
  retryButton: {
    borderRadius: 999,
    backgroundColor: '#111111',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  retryText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ffffff',
  },
  skeletonBody: {
    gap: 10,
  },
  skeletonValue: {
    marginTop: 7,
  },
});
