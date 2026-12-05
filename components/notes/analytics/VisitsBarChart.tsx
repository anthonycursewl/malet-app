import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { NoteAnalyticsDay } from '@/shared/entities/NoteAnalytics';
import { formatCount, formatDayLong, formatDayTick } from './format';

const CHART_HEIGHT = 132;
const CARD_PADDING = 14;
const MIN_BAR_WIDTH = 8;
const BAR_GAP = 4;

interface VisitsBarChartProps {
  data: NoteAnalyticsDay[];
}

/**
 * Serie diaria en barras monocromas. Se adapta al ancho disponible y, cuando
 * hay muchos días, permite desplazarse horizontalmente sin agregar librerías.
 */
export default function VisitsBarChart({ data }: VisitsBarChartProps) {
  const { t } = useTranslation('notes');
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const availableWidth = Math.max(
    containerWidth || windowWidth - 28 - CARD_PADDING * 2,
    280
  );
  const total = data.reduce((sum, day) => sum + day.views, 0);
  const max = data.reduce((top, day) => Math.max(top, day.views), 0);
  const peakIndex = data.reduce(
    (best, day, index) => (day.views > data[best].views ? index : best),
    0
  );
  const peak = data[peakIndex];

  const barWidth =
    data.length > 0 && data.length <= 31
      ? Math.max(
          MIN_BAR_WIDTH,
          Math.floor(
            (availableWidth - BAR_GAP * (data.length - 1)) / data.length
          )
        )
      : 10;
  const chartWidth = Math.max(
    availableWidth,
    data.length * (barWidth + BAR_GAP) - BAR_GAP
  );
  const labelStep = Math.max(1, Math.ceil(data.length / 6));
  const activeDay = activeIndex !== null ? data[activeIndex] : null;

  if (data.length === 0 || total === 0) {
    return (
      <View style={styles.empty}>
        <TextMalet style={styles.emptyText}>
          {t('analytics.chart.empty')}
        </TextMalet>
      </View>
    );
  }

  return (
    <View
      style={styles.wrap}
      onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}
    >
      <View style={styles.summaryRow}>
        <View style={styles.legend}>
          <View style={styles.legendDot} />
          <TextMalet style={styles.legendText}>
            {t('analytics.chart.views')}
          </TextMalet>
        </View>
        <TextMalet style={styles.peakText} numberOfLines={1}>
          {t('analytics.chart.peak', {
            count: formatCount(peak?.views ?? 0),
            date: formatDayLong(peak?.date ?? ''),
          })}
        </TextMalet>
      </View>

      <View style={styles.caption}>
        <TextMalet style={styles.captionDay} numberOfLines={1}>
          {activeDay
            ? formatDayLong(activeDay.date)
            : t('analytics.chart.tapBar')}
        </TextMalet>
        <TextMalet style={styles.captionValue} numberOfLines={1}>
          {activeDay
            ? t('analytics.chart.daySummary', {
                views: formatCount(activeDay.views),
                visitors: formatCount(activeDay.visitors),
              })
            : t('analytics.chart.total', {
                count: formatCount(total),
              })}
        </TextMalet>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ width: chartWidth }}
      >
        <View style={styles.chart}>
          <View style={styles.barsRow}>
            {data.map((day, index) => {
              const height =
                day.views > 0 ? Math.max(3, (day.views / max) * CHART_HEIGHT) : 0;
              const isActive = activeIndex === index;
              const isPeak = index === peakIndex;

              return (
                <Pressable
                  key={day.date}
                  onPress={() => setActiveIndex(isActive ? null : index)}
                  accessibilityRole="button"
                  accessibilityLabel={t('analytics.chart.barAccessibility', {
                    date: formatDayLong(day.date),
                    count: formatCount(day.views),
                  })}
                  style={[styles.barSlot, { width: barWidth }]}
                >
                  <View
                    style={[
                      styles.bar,
                      {
                        width: barWidth,
                        height,
                        backgroundColor: isPeak
                          ? '#111111'
                          : isActive
                            ? '#5b5b5b'
                            : '#d6d6d6',
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>

          <View style={styles.labelsRow}>
            {data.map((day, index) => (
              <View key={`label-${day.date}`} style={{ width: barWidth }}>
                {index % labelStep === 0 || index === data.length - 1 ? (
                  <TextMalet style={styles.axisLabel} numberOfLines={1}>
                    {formatDayTick(day.date)}
                  </TextMalet>
                ) : null}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 2,
    backgroundColor: '#111111',
  },
  legendText: {
    fontSize: 11.5,
    color: '#6b6b6b',
    fontWeight: '600',
  },
  peakText: {
    flexShrink: 1,
    fontSize: 11,
    color: '#8a8a8a',
    textAlign: 'right',
  },
  caption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f7f7f7',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
  captionDay: {
    flexShrink: 1,
    fontSize: 11.5,
    color: '#555555',
    fontWeight: '600',
  },
  captionValue: {
    flexShrink: 1,
    fontSize: 11,
    color: '#8a8a8a',
    textAlign: 'right',
  },
  chart: {
    paddingTop: 4,
  },
  barsRow: {
    height: CHART_HEIGHT + 2,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: BAR_GAP,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#dcdcdc',
  },
  barSlot: {
    height: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  labelsRow: {
    flexDirection: 'row',
    gap: BAR_GAP,
    paddingTop: 6,
  },
  axisLabel: {
    fontSize: 9,
    color: '#9a9a9a',
    textAlign: 'center',
  },
  empty: {
    paddingVertical: 22,
    paddingHorizontal: 8,
  },
  emptyText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#8a8a8a',
    textAlign: 'center',
  },
});
