import TextMalet from '@/components/TextMalet/TextMalet';
import { spacing } from '@/shared/theme';
import React from 'react';
import { StyleSheet, View } from 'react-native';

interface UpdateProgressProps {
  ratio: number;
}

export default function UpdateProgress({ ratio }: UpdateProgressProps) {
  const percent = Math.round(Math.min(1, Math.max(0, ratio)) * 100);

  return (
    <View
      style={styles.wrapper}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Descargando actualización: ${percent}%`}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>
      <TextMalet style={styles.label}>{percent}%</TextMalet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.small,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#0f172a',
  },
  label: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: '#475569',
    minWidth: 36,
    textAlign: 'right',
  },
});
