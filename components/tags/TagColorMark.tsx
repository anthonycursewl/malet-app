import React from 'react';
import { StyleSheet, View } from 'react-native';

const OPACITIES = [0.32, 0.55, 0.32, 0.55, 1, 0.55, 0.32, 0.55, 0.32];

/** Marca de color 3×3: un cuadrado compuesto por cuadros pequeños. */
export default function TagColorMark({
  color,
  size = 16,
}: {
  color: string;
  size?: number;
}) {
  return (
    <View style={[styles.mark, { width: size, height: size }]}>
      {[0, 1, 2].map((row) => (
        <View key={row} style={styles.row}>
          {[0, 1, 2].map((column) => (
            <View
              key={column}
              style={[
                styles.cell,
                {
                  backgroundColor: color,
                  opacity: OPACITIES[row * 3 + column],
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
  mark: {
    padding: 1.5,
    gap: 1,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 4,
    backgroundColor: '#ffffff',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    gap: 1,
  },
  cell: {
    flex: 1,
    borderRadius: 1,
  },
});
