import { Clock3, MapPin, MonitorSmartphone, MousePointerClick, Network } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { NoteAnalyticsRecentVisit } from '@/shared/entities/NoteAnalytics';
import {
  formatDevice,
  formatDuration,
  formatReferrer,
  formatScrollDepth,
  formatVisitTime,
} from './format';

interface RecentVisitsCardProps {
  visits: NoteAnalyticsRecentVisit[];
}

const dash = (value: string | null | undefined): string =>
  value?.trim() || '—';

/**
 * Últimas visitas en tarjetas apiladas. La IP nunca se renderiza: apenas se
 * usa el resto de datos derivados y anonimizados.
 */
export default function RecentVisitsCard({ visits }: RecentVisitsCardProps) {
  const { t } = useTranslation('notes');
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View>
          <TextMalet style={styles.title}>{t('analytics.recent.title')}</TextMalet>
          <TextMalet style={styles.subtitle}>
            {t('analytics.recent.subtitle')}
          </TextMalet>
        </View>
        <TextMalet style={styles.chip}>{visits.length}</TextMalet>
      </View>

      {visits.length === 0 ? (
        <TextMalet style={styles.empty}>
          {t('analytics.recent.empty')}
        </TextMalet>
      ) : (
        <View style={styles.list}>
          {visits.map((visit, index) => {
            const location =
              [visit.city, visit.region].filter(Boolean).join(', ') ||
              dash(visit.country);
            const network = [visit.isp?.trim(), visit.asn?.trim()]
              .filter(Boolean)
              .join(' · ');

            return (
              <View
                key={`${visit.viewedAt}-${index}`}
                style={styles.visit}
              >
                <View style={styles.visitTop}>
                  <View style={styles.metaInline}>
                    <Clock3 size={12} color="#8a8a8a" />
                    <TextMalet style={styles.time}>
                      {formatVisitTime(visit.viewedAt)}
                    </TextMalet>
                  </View>
                  <View style={styles.metaInline}>
                    <MapPin size={12} color="#8a8a8a" />
                    <TextMalet
                      style={styles.location}
                      numberOfLines={1}
                    >
                      {location}
                    </TextMalet>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <View style={styles.metaInline}>
                    <MonitorSmartphone size={12} color="#6b6b6b" />
                    <TextMalet style={styles.metaText} numberOfLines={1}>
                      {formatDevice(visit.deviceType)} · {dash(visit.browser)} ·{' '}
                      {dash(visit.os)}
                    </TextMalet>
                  </View>
                </View>

                {/* ISP y ASN son datos de red anonimizados; la IP no se muestra. */}
                {!!network && (
                  <View style={styles.metaRow}>
                    <View style={styles.metaInline}>
                      <Network size={12} color="#6b6b6b" />
                      <TextMalet
                        style={styles.metaText}
                        numberOfLines={1}
                        accessibilityLabel={t(
                          'analytics.recent.networkAccessibility',
                          { network }
                        )}
                      >
                        {network}
                      </TextMalet>
                    </View>
                  </View>
                )}

                <View style={styles.footer}>
                  <View style={styles.metaInline}>
                    <Clock3 size={11} color="#9a9a9a" />
                    <TextMalet style={styles.footerText}>
                      {formatDuration(visit.durationMs)}
                    </TextMalet>
                  </View>
                  <View style={styles.metaInline}>
                    <MousePointerClick size={11} color="#9a9a9a" />
                    <TextMalet style={styles.footerText}>
                      {t('analytics.recent.scroll', {
                        value: formatScrollDepth(visit.scrollDepth),
                      })}
                    </TextMalet>
                  </View>
                  <TextMalet
                    style={styles.referrer}
                    numberOfLines={1}
                  >
                    {formatReferrer(visit.referrer)}
                  </TextMalet>
                </View>
              </View>
            );
          })}
        </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111111',
  },
  subtitle: {
    marginTop: 2,
    fontSize: 11.5,
    color: '#8a8a8a',
  },
  chip: {
    minWidth: 26,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#555555',
    backgroundColor: '#f4f4f4',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  list: {
    gap: 8,
  },
  visit: {
    backgroundColor: '#fafafa',
    borderRadius: 11,
    padding: 10,
    gap: 6,
  },
  visitTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaInline: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  time: {
    fontSize: 11,
    fontWeight: '600',
    color: '#555555',
  },
  location: {
    flexShrink: 1,
    fontSize: 11,
    color: '#6b6b6b',
    textAlign: 'right',
  },
  metaText: {
    flexShrink: 1,
    fontSize: 11,
    color: '#555555',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e8e8e8',
    paddingTop: 6,
  },
  footerText: {
    fontSize: 10.5,
    color: '#8a8a8a',
  },
  referrer: {
    flex: 1,
    minWidth: 80,
    fontSize: 10.5,
    color: '#9a9a9a',
    textAlign: 'right',
  },
  empty: {
    fontSize: 12,
    color: '#8a8a8a',
    paddingVertical: 6,
  },
});
