import TextMalet from '@/components/TextMalet/TextMalet';
import { formatPercent } from '@/shared/i18n/format';
import { spacing } from '@/shared/theme';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

interface UpdateProgressProps {
  ratio: number;
}

export default function UpdateProgress({ ratio }: UpdateProgressProps) {
  const { t } = useTranslation('updates');
  const percent = formatPercent(Math.min(1, Math.max(0, ratio)));

  return (
    <View
      style={styles.wrapper}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('progress.accessibility', { percent })}
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.round(Math.min(1, Math.max(0, ratio)) * 100),
      }}
    >
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%`,
            },
          ]}
        />
      </View>
      <TextMalet style={styles.label}>{percent}</TextMalet>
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
