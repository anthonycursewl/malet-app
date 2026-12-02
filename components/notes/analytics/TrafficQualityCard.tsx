import { Ban, Bot, ShieldAlert, ShieldCheck } from 'lucide-react-native';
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
  const stats = [
    {
      label: 'Válidas',
      value: quality.validViews,
      icon: <ShieldCheck size={14} color="#2f8f5b" />,
    },
    {
      label: 'Descartadas',
      value: quality.discardedViews,
      icon: <Ban size={14} color="#8a8a8a" />,
    },
    {
      label: 'Sospechosas',
      value: quality.suspiciousViews,
      icon: <ShieldAlert size={14} color="#b45309" />,
    },
    {
      label: 'Bots',
      value: quality.botViews,
      icon: <Bot size={14} color="#555555" />,
    },
  ];

  return (
    <View style={styles.card}>
      <View>
        <TextMalet style={styles.title}>Calidad del tráfico</TextMalet>
        <TextMalet style={styles.subtitle}>
          Clasificación automática de visitas. En modo sombra no se descarta
          ninguna vista todavía.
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
            Señales más frecuentes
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
          Sin señales de riesgo registradas en este período.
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
