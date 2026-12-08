import React from 'react';
import { StyleSheet, View } from 'react-native';

export type AsciiIconName =
  | 'more'
  | 'notes'
  | 'subscriptions'
  | 'tags'
  | 'ai'
  | 'calculator';

const PATTERNS: Record<AsciiIconName, string[]> = {
  more: ['00100', '01110', '10101', '00000', '00000'],
  notes: ['11110', '10001', '10101', '10001', '11110'],
  subscriptions: ['01110', '10001', '00100', '10001', '01110'],
  tags: ['01010', '11111', '01010', '11111', '01010'],
  ai: ['00100', '01110', '11111', '01110', '00100'],
  calculator: ['11111', '10001', '11111', '10101', '11111'],
};

const GRAY_TONES = ['#27272a', '#52525b', '#a1a1aa', '#d4d4d8'];

/** Icono pixelado 5×5 dibujado con cuadros, sin depender de una fuente. */
export default function AsciiIcon({
  name,
  size = 3,
  tones = GRAY_TONES,
}: {
  name: AsciiIconName;
  size?: number;
  tones?: string[];
}) {
  return (
    <View style={styles.grid}>
      {PATTERNS[name].map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {[...row].map((cell, cellIndex) => (
            <View
              key={cellIndex}
              style={[
                styles.cell,
                {
                  width: size,
                  height: size,
                  backgroundColor:
                    cell === '1'
                      ? tones[(rowIndex + cellIndex) % tones.length]
                      : 'transparent',
                },
              ]}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: 1,
  },
  row: {
    flexDirection: 'row',
    gap: 1,
  },
  cell: {
    borderRadius: 0.5,
  },
});
