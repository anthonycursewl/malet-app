import React, { useCallback, useEffect, useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  Animated,
  Easing,
  Image,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ChevronLeft, ChevronDown, ChevronRight, SlidersHorizontal, Wallet, TrendingDown, TrendingUp, ArrowRightLeft, Tag, Zap, ChartBar } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import TextMalet from '@/components/TextMalet/TextMalet';
import LineChart from '@/components/Analytics/LineChart';
import TagDistribution from '@/components/Analytics/TagDistribution';
import SummaryCard from '@/components/Analytics/SummaryCard';
import TypeBreakdown from '@/components/Analytics/TypeBreakdown';
import AnalyticsHighlights from '@/components/Analytics/Highlights';
import ChartFilterModal, { ChartFilterKey } from '@/components/Analytics/ChartFilterModal';
import { SkeletonSummaryCard, SkeletonChart, SkeletonTags, SkeletonBlock } from '@/components/Analytics/Skeletons';
import { SkeletonShimmer } from '@/components/cuaderno/Skeletons';
import ModalAccounts from '@/components/Modals/ModalAccounts/ModalAccounts';
import { useAnalyticsStore } from '@/shared/stores/useAnalyticsStore';
import { useAccountStore } from '@/shared/stores/useAccountStore';
import { formatDate, formatNumber } from '@/shared/i18n/format';
import { getCurrencyIcon } from '@/shared/services/currency/currencyService';
import { colors } from '@/shared/theme/colors';

function getFilterDateRange(key: ChartFilterKey, monthDate: Date): { from: string; to: string } {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth() + 1;
  const lastDay = new Date(year, month, 0).getDate();
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  switch (key) {
    case 'daily': {
      const d = new Date(year, month - 1, 1);
      const from = d.toISOString().slice(0, 10);
      return { from, to: monthEnd };
    }
    case 'weekly': {
      const d = new Date(year, month - 1, 1);
      const from = d.toISOString().slice(0, 10);
      return { from, to: monthEnd };
    }
    case 'monthly':
      return { from: monthStart, to: monthEnd };
    case 'quarterly': {
      const quarterStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
      const qStart = `${year}-${String(quarterStartMonth).padStart(2, '0')}-01`;
      const qLastDay = new Date(year, quarterStartMonth + 2, 0).getDate();
      const qEnd = `${year}-${String(quarterStartMonth + 2).padStart(2, '0')}-${String(qLastDay).padStart(2, '0')}`;
      return { from: qStart, to: qEnd };
    }
    case 'semestral': {
      const halfStartMonth = month <= 6 ? 1 : 7;
      const hStart = `${year}-${String(halfStartMonth).padStart(2, '0')}-01`;
      const hLastDay = new Date(year, halfStartMonth + 5, 0).getDate();
      const hEnd = `${year}-${String(halfStartMonth + 5).padStart(2, '0')}-${String(hLastDay).padStart(2, '0')}`;
      return { from: hStart, to: hEnd };
    }
    case 'yearly':
      return { from: `${year}-01-01`, to: `${year}-12-31` };
    case 'custom':
      return { from: monthStart, to: monthEnd };
  }
}

function formatCompactCurrency(v: number): string {
  if (v >= 1000000) return `$${formatNumber(v / 1000000, { maximumFractionDigits: 1 })}M`;
  if (v >= 1000) return `$${formatNumber(v / 1000, { maximumFractionDigits: 1 })}K`;
  return `$${formatNumber(v, { maximumFractionDigits: 0 })}`;
}

function FadeInSection({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(12));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 400,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 400,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, opacity, translateY]);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

export default function AnalyticsScreen() {
  const { t, i18n } = useTranslation('analytics');
  const [refreshing, setRefreshing] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [chartFilter, setChartFilter] = useState<ChartFilterKey>('monthly');
  const [customFrom, setCustomFrom] = useState<string | undefined>();
  const [customTo, setCustomTo] = useState<string | undefined>();

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const {
    loadingSummary,
    loadingChart,
    loadingTags,
    summary,
    daily,
    tags,
    fetchSummary,
    fetchRange,
    fetchTags,
  } = useAnalyticsStore();

  const selectedAccount = useAccountStore((s) => s.selectedAccount);

  const dateRange = useMemo(() => {
    const monthRange = {
      from: `${selectedMonth.getFullYear()}-${String(selectedMonth.getMonth() + 1).padStart(2, '0')}-01`,
      to: `${selectedMonth.getFullYear()}-${String(selectedMonth.getMonth() + 1).padStart(2, '0')}-${String(new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 0).getDate()).padStart(2, '0')}`,
    };
    return monthRange;
  }, [selectedMonth]);

  const chartDateRange = useMemo(() => {
    if (chartFilter === 'custom' && customFrom && customTo) {
      return { from: customFrom, to: customTo };
    }
    return getFilterDateRange(chartFilter, selectedMonth);
  }, [chartFilter, selectedMonth, customFrom, customTo]);

  const loadData = useCallback(async () => {
    const accountFilter = selectedAccount ? { account_id: selectedAccount.id } : undefined;
    await Promise.all([
      fetchSummary({ ...accountFilter, ...dateRange }),
      fetchRange({ ...accountFilter, ...chartDateRange }, { sort_by: 'date', order: 'asc', limit: 366 }),
      fetchTags({ ...accountFilter, ...dateRange }, { sort_by: 'total', order: 'desc', limit: 10 }),
    ]);
    setHasLoaded(true);
  }, [selectedAccount, dateRange, chartDateRange, fetchSummary, fetchRange, fetchTags]);

  useEffect(() => {
    // Carga inicial desde el store; la respuesta async es la que actualiza
    // el estado de la pantalla.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const goToPrevMonth = useCallback(() => {
    setSelectedMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  }, []);

  const goToNextMonth = useCallback(() => {
    setSelectedMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  }, []);

  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return selectedMonth.getFullYear() === now.getFullYear() && selectedMonth.getMonth() === now.getMonth();
  }, [selectedMonth]);

  const monthLabel = useMemo(() => {
    const name = formatDate(selectedMonth, { month: 'long' });
    const capitalized = name.charAt(0).toUpperCase() + name.slice(1);
    return `${capitalized} ${selectedMonth.getFullYear()}`;
  }, [selectedMonth, i18n.language]);

  const handleFilterSelect = useCallback((result: { key: ChartFilterKey; from?: string; to?: string }) => {
    setChartFilter(result.key);
    if (result.key === 'custom' && result.from && result.to) {
      setCustomFrom(result.from);
      setCustomTo(result.to);
    }
  }, []);

  const chartData = useMemo(() => {
    return daily.map((p: any) => ({
      label: p.date ? new Date(p.date + 'T00:00:00').getDate().toString() : '',
      value: p.total,
    }));
  }, [daily]);

  const chartWidth = Dimensions.get('window').width - 48;

  const isLoadingSummary = loadingSummary && !hasLoaded;
  const isLoadingChart = loadingChart;
  const isLoadingTags = loadingTags && !hasLoaded;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft size={22} color={colors.text.primary} />
        </TouchableOpacity>
        <TextMalet style={styles.headerTitle}>{t('title')}</TextMalet>
        <View style={styles.backBtn} />
      </View>

      {/* Account Selector */}
      <TouchableOpacity
        style={styles.accountSelector}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.7}
      >
        {selectedAccount && (
          <Image
            source={{ uri: getCurrencyIcon(selectedAccount.currency) }}
            style={styles.accountSelectorIcon}
          />
        )}
        <TextMalet style={styles.accountSelectorLabel} numberOfLines={1}>
          {selectedAccount?.name || t('allAccounts')}
        </TextMalet>
        <ChevronDown size={14} color="rgba(0,0,0,0.4)" />
      </TouchableOpacity>

      <ModalAccounts visible={modalVisible} onClose={() => setModalVisible(false)} />
      <ChartFilterModal
        visible={filterModalVisible}
        onClose={() => setFilterModalVisible(false)}
        onSelect={handleFilterSelect}
        currentFilter={chartFilter}
        customFrom={customFrom}
        customTo={customTo}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary.main} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Month Selector */}
        <FadeInSection delay={0}>
          <View style={styles.monthSelector}>
            <TouchableOpacity onPress={goToPrevMonth} style={styles.monthArrow}>
              <ChevronLeft size={20} color="rgba(0,0,0,0.6)" />
            </TouchableOpacity>
            <TextMalet style={styles.monthLabel}>{monthLabel}</TextMalet>
            {isCurrentMonth ? (
              <View style={styles.monthArrow} />
            ) : (
              <TouchableOpacity onPress={goToNextMonth} style={styles.monthArrow}>
                <ChevronRight size={20} color="rgba(0,0,0,0.6)" />
              </TouchableOpacity>
            )}
          </View>
        </FadeInSection>

        {/* Summary Cards */}
        {isLoadingSummary ? (
          <View style={styles.summaryRow}>
            <SkeletonSummaryCard position="left" />
            <SkeletonSummaryCard position="right" />
          </View>
        ) : summary ? (
          <>
            <FadeInSection delay={60}>
              <View style={styles.summaryRow}>
                <SummaryCard
                  label={t('summary.expense')}
                  amount={summary.total_spent}
                  color={colors.error.main}
                  icon={<TrendingDown size={14} color={colors.error.main} />}
                  position="left"
                />
                <SummaryCard
                  label={t('summary.income')}
                  amount={summary.total_saved}
                  color={colors.success.main}
                  icon={<TrendingUp size={14} color={colors.success.main} />}
                  position="right"
                />
              </View>
            </FadeInSection>
            <FadeInSection delay={120}>
              <View style={styles.summaryRow}>
                <SummaryCard
                  label={t('summary.netFlow')}
                  amount={summary.net_flow}
                  color={summary.net_flow >= 0 ? colors.success.main : colors.error.main}
                  icon={<ArrowRightLeft size={14} color={colors.text.secondary} />}
                  position="left"
                />
                <SummaryCard
                  label={t('summary.transactions')}
                  amount={summary.transaction_count}
                  icon={<Wallet size={14} color={colors.primary.main} />}
                  position="right"
                  format="integer"
                />
              </View>
            </FadeInSection>
          </>
        ) : null}

        {/* Chart */}
        <FadeInSection delay={isLoadingSummary ? 200 : 180}>
          <View style={styles.section}>
            <View style={styles.chartHeader}>
              <TextMalet style={styles.sectionTitle}>{t('trend')}</TextMalet>
              <TouchableOpacity
                style={styles.filterBtn}
                onPress={() => setFilterModalVisible(true)}
                activeOpacity={0.7}
              >
                <SlidersHorizontal size={14} color="rgba(0,0,0,0.5)" />
                <TextMalet style={styles.filterBtnText}>{t(`filters.${chartFilter}`)}</TextMalet>
              </TouchableOpacity>
            </View>
            <View style={styles.chartContainer}>
              {isLoadingSummary || isLoadingChart ? (
                <SkeletonChart />
              ) : (
                <LineChart
                  data={chartData}
                  width={chartWidth}
                  height={180}
                  lineColor={colors.primary.main}
                  formatValue={formatCompactCurrency}
                />
              )}
            </View>
          </View>
        </FadeInSection>

        {/* Highlights */}
        <FadeInSection delay={isLoadingSummary ? 230 : 210}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Zap size={16} color={colors.text.secondary} />
              <View style={styles.sectionTitleBlock}>
                <TextMalet style={styles.sectionTitle}>{t('highlights.title')}</TextMalet>
                <TextMalet style={styles.sectionSubtitle}>
                  {t('highlights.subtitle')}
                </TextMalet>
              </View>
            </View>
            {isLoadingChart ? (
              <SkeletonShimmer style={styles.skeletonStack}>
                <SkeletonBlock width="100%" height={42} borderRadius={10} />
                <SkeletonBlock width="100%" height={42} borderRadius={10} />
                <SkeletonBlock width="100%" height={58} borderRadius={10} />
              </SkeletonShimmer>
            ) : (
              <AnalyticsHighlights points={daily} />
            )}
          </View>
        </FadeInSection>

        {/* Type Breakdown */}
        <FadeInSection delay={isLoadingSummary ? 280 : 250}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <ChartBar size={16} color={colors.text.secondary} />
              <View style={styles.sectionTitleBlock}>
                <TextMalet style={styles.sectionTitle}>{t('types.title')}</TextMalet>
                <TextMalet style={styles.sectionSubtitle}>
                  {t('types.subtitle', { month: monthLabel.toLowerCase() })}
                </TextMalet>
              </View>
            </View>
            {isLoadingSummary ? (
              <SkeletonShimmer style={styles.skeletonStack}>
                <SkeletonBlock width="100%" height={36} borderRadius={10} />
                <SkeletonBlock width="100%" height={36} borderRadius={10} />
                <SkeletonBlock width="100%" height={36} borderRadius={10} />
              </SkeletonShimmer>
            ) : summary ? (
              <TypeBreakdown summary={summary} />
            ) : (
              <TextMalet style={styles.emptyText}>{t('types.unavailable')}</TextMalet>
            )}
          </View>
        </FadeInSection>

        {/* Tags Distribution */}
        <FadeInSection delay={isLoadingSummary ? 300 : 260}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Tag size={16} color={colors.text.secondary} />
              <TextMalet style={styles.sectionTitle}>{t('tags.title')}</TextMalet>
            </View>
            {isLoadingSummary || isLoadingTags ? (
              <SkeletonTags />
            ) : (
              <TagDistribution tags={tags} />
            )}
          </View>
        </FadeInSection>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background.default,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.background.default,
  },
  backBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text.primary,
  },
  accountSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderStyle: 'dashed',
    maxWidth: 220,
  },
  accountSelectorIcon: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  accountSelectorLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.common.white,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  monthArrow: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  monthLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text.primary,
    letterSpacing: -0.3,
  },
  summaryRow: {
    flexDirection: 'row',
  },
  section: {
    backgroundColor: colors.common.white,
    borderRadius: 14,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.04)',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  filterBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(0,0,0,0.55)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitleBlock: {
    flex: 1,
    gap: 1,
  },
  sectionSubtitle: {
    fontSize: 11,
    color: 'rgba(0,0,0,0.4)',
  },
  skeletonStack: {
    gap: 8,
  },
  emptyText: {
    fontSize: 12,
    color: 'rgba(0,0,0,0.4)',
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.primary,
  },
  chartContainer: {
    marginTop: 4,
  },
});
