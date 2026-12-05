import { Ban, Bot, ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { NoteAnalyticsQuality } from '@/shared/entities/NoteAnalytics';
import { formatCount, formatReason } from './format';

interface TrafficQualityCardProps {
  quality: NoteAnalyticsQuality;
}

/** Clasificación automática de visitas y señales de riesgo más frecuentes. */
export default function TrafficQualityCard({
  quality,
}: TrafficQualityCardProps) {
  const { t } = useTranslation('notes');
  const stats = [
    {
      label: t('analytics.quality.valid'),
      value: quality.validViews,
      icon: <ShieldCheck size={14} color="#2f8f5b" />,
    },
    {
      label: t('analytics.quality.discarded'),
      value: quality.discardedViews,
      icon: <Ban size={14} color="#8a8a8a" />,
    },
    {
      label: t('analytics.quality.suspicious'),
      value: quality.suspiciousViews,
      icon: <ShieldAlert size={14} color="#b45309" />,
    },
    {
      label: t('analytics.quality.bots'),
      value: quality.botViews,
      icon: <Bot size={14} color="#555555" />,
    },
  ];

  return (
    <View style={styles.card}>
      <View>
        <TextMalet style={styles.title}>{t('analytics.quality.title')}</TextMalet>
        <TextMalet style={styles.subtitle}>
          {t('analytics.quality.subtitle')}
        </TextMalet>
      </View>

      <View style={styles.stats}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.stat}>
            <View style={styles.statLabel}>
              {stat.icon}
              <TextMalet style={styles.statLabelText}>{stat.label}</TextMalet>
            </View>
            <TextMalet style={styles.statValue}>
              {formatCount(stat.value)}
            </TextMalet>
          </View>
        ))}
      </View>

      {quality.topReasons.length > 0 ? (
        <View style={styles.reasons}>
          <TextMalet style={styles.reasonsLabel}>
            {t('analytics.quality.topReasons')}
          </TextMalet>
          <View style={styles.reasonList}>
            {quality.topReasons.map((reason) => (
              <View key={reason.key} style={styles.reason}>
                <TextMalet style={styles.reasonLabel} numberOfLines={1}>
                  {formatReason(reason.key)}
                </TextMalet>
                <TextMalet style={styles.reasonCount}>
                  {formatCount(reason.count)}
                </TextMalet>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <TextMalet style={styles.empty}>
          {t('analytics.quality.empty')}
        </TextMalet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 14,
    gap: 12,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111111',
  },
  subtitle: {
    marginTop: 3,
    fontSize: 11.5,
    lineHeight: 16,
    color: '#8a8a8a',
  },
  stats: {
    flexDirection: 'row',
    gap: 6,
  },
  stat: {
    flex: 1,
    backgroundColor: '#f8f8f8',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 8,
    gap: 5,
  },
  statLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statLabelText: {
    flexShrink: 1,
    fontSize: 9.5,
    fontWeight: '600',
    color: '#6b6b6b',
  },
  statValue: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1c1c1c',
    letterSpacing: -0.3,
  },
  reasons: {
    gap: 6,
  },
  reasonsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#555555',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  reasonList: {
    gap: 5,
  },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: '#fafafa',
  },
  reasonLabel: {
    flex: 1,
    fontSize: 11.5,
    color: '#4a4a4a',
  },
  reasonCount: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#222222',
  },
  empty: {
    fontSize: 11.5,
    color: '#8a8a8a',
  },
});
