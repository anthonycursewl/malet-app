import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import TextMalet from '@/components/TextMalet/TextMalet';
import { NoteAnalyticsBreakdownItem } from '@/shared/entities/NoteAnalytics';
import { formatCount } from './format';

interface BreakdownCardProps {
  title: string;
  icon: ReactNode;
  items: NoteAnalyticsBreakdownItem[];
  limit?: number;
}

/**
 * Lista compacta con barra proporcional. Muestra como máximo `limit` filas
 * para que las tarjetas no crezcan sin control; el total sigue visible.
 */
export default function BreakdownCard({
  title,
  icon,
  items,
  limit = 6,
}: BreakdownCardProps) {
  const { t } = useTranslation('notes');
  const rows = items.slice(0, limit);
  const max = rows.reduce((top, item) => Math.max(top, item.count), 0);
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <View style={styles.icon}>{icon}</View>
          <TextMalet style={styles.title} numberOfLines={1}>
            {title}
          </TextMalet>
        </View>
        <TextMalet style={styles.chip}>
          {items.length > limit
            ? t('analytics.topN', { count: limit })
            : formatCount(total)}
        </TextMalet>
      </View>

      {rows.length === 0 ? (
        <TextMalet style={styles.empty}>—</TextMalet>
      ) : (
        <View style={styles.list}>
          {rows.map((item) => (
            <View key={item.id} style={styles.row}>
              <View style={styles.rowHead}>
                <TextMalet style={styles.label} numberOfLines={1}>
                  {item.label}
                </TextMalet>
                <TextMalet style={styles.count}>
                  {formatCount(item.count)}
                </TextMalet>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${
                        max > 0
                          ? Math.max(3, Math.round((item.count / max) * 100))
                          : 0
                      }%`,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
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
    padding: 12,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heading: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  icon: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: '#f4f4f4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flexShrink: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#222222',
  },
  chip: {
    fontSize: 10.5,
    color: '#8a8a8a',
    fontWeight: '600',
  },
  list: {
    gap: 8,
  },
  row: {
    gap: 4,
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    flex: 1,
    fontSize: 11.5,
    color: '#444444',
  },
  count: {
    fontSize: 11,
    fontWeight: '700',
    color: '#222222',
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#eeeeee',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#3a3a3a',
  },
  empty: {
    fontSize: 12,
    color: '#9a9a9a',
    paddingVertical: 6,
  },
});
