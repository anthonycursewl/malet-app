import { StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  SkeletonBlock as SharedSkeletonBlock,
  SkeletonShimmer,
} from '@/components/cuaderno/Skeletons';

interface SkeletonBlockProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

/**
 * Bloque base del módulo de analítica. Es estático: el brillo lo aporta el
 * `SkeletonShimmer` compartido que envuelve cada tarjeta/grupo.
 */
export function SkeletonBlock({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style,
}: SkeletonBlockProps) {
  return (
    <SharedSkeletonBlock
      w={width as any}
      h={height}
      r={borderRadius}
      style={style}
    />
  );
}

interface SkeletonCardProps {
  style?: ViewStyle;
}

export function SkeletonSummaryCard({
  style,
  position,
}: SkeletonCardProps & { position?: 'left' | 'right' }) {
  const cardStyle: ViewStyle[] = [styles.skeletonCard];
  if (position === 'left') cardStyle.push({ borderRightWidth: 0 });
  else if (position === 'right') cardStyle.push({ borderLeftWidth: 0 });
  if (style) cardStyle.push(style);

  return (
    <View style={cardStyle}>
      <SkeletonShimmer style={styles.skeletonCardInner}>
        <View style={styles.skeletonCardHeader}>
          <SkeletonBlock width={14} height={14} borderRadius={7} />
          <SkeletonBlock width={70} height={12} borderRadius={6} />
        </View>
        <SkeletonBlock width={100} height={22} borderRadius={8} />
      </SkeletonShimmer>
    </View>
  );
}

export function SkeletonChart({ style }: SkeletonCardProps) {
  const linePath =
    'M 10 120 C 50 80, 90 140, 130 90 C 170 40, 210 110, 250 70 C 290 30, 330 100, 350 60';

  return (
    <View style={[styles.skeletonChart, style]}>
      <SkeletonShimmer>
        <View style={styles.skeletonChartInner}>
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
            <View
              key={ratio}
              style={[styles.gridLine, { bottom: `${ratio * 100}%` }]}
            />
          ))}
          <Svg
            width="100%"
            height={160}
            viewBox="0 0 360 160"
            style={styles.skeletonLine}
          >
            <Path
              d={linePath}
              stroke="rgba(0,0,0,0.06)"
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
            />
          </Svg>
        </View>
        <View style={styles.skeletonLabels}>
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
            <SkeletonBlock key={i} width={16} height={8} borderRadius={4} />
          ))}
        </View>
      </SkeletonShimmer>
    </View>
  );
}

/** Anchos fijos por fila: sin `Math.random()` el layout es estable. */
const PRIMARY_TAG_WIDTHS = ['62%', '54%', '70%'];
const SECONDARY_TAG_WIDTHS = ['48%', '58%'];

export function SkeletonTags({ style }: SkeletonCardProps) {
  return (
    <SkeletonShimmer style={[styles.skeletonTags, style]}>
      <SkeletonBlock
        width={80}
        height={12}
        borderRadius={6}
        style={{ marginBottom: 4 }}
      />
      {PRIMARY_TAG_WIDTHS.map((width, index) => (
        <View key={`e-${index}`} style={styles.skeletonTagRow}>
          <SkeletonBlock width={10} height={10} borderRadius={5} />
          <SkeletonBlock width={width} height={10} borderRadius={5} />
          <SkeletonBlock width={50} height={10} borderRadius={5} />
        </View>
      ))}
      <SkeletonBlock
        width={80}
        height={12}
        borderRadius={6}
        style={{ marginTop: 8, marginBottom: 4 }}
      />
      {SECONDARY_TAG_WIDTHS.map((width, index) => (
        <View key={`i-${index}`} style={styles.skeletonTagRow}>
          <SkeletonBlock width={10} height={10} borderRadius={5} />
          <SkeletonBlock width={width} height={10} borderRadius={5} />
          <SkeletonBlock width={50} height={10} borderRadius={5} />
        </View>
      ))}
    </SkeletonShimmer>
  );
}

const styles = StyleSheet.create({
  skeletonCard: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 14,
  },
  skeletonCardInner: {
    gap: 8,
  },
  skeletonCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  skeletonChart: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  skeletonChartInner: {
    height: 160,
    position: 'relative',
    overflow: 'hidden',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  skeletonLine: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  skeletonLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  skeletonTags: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  skeletonTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
