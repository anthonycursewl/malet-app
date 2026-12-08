import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet } from 'react-native';

/** Barra de gradiente que representa la paleta de un tag. */
export default function TagPaletteBar({
  colors,
  width = 52,
  height = 6,
}: {
  colors: string[];
  width?: number;
  height?: number;
}) {
  if (colors.length === 0) return null;

  const stops = colors.length === 1 ? [colors[0], colors[0]] : colors;

  return (
    <LinearGradient
      colors={stops as [string, string, ...string[]]}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={[styles.bar, { width, height }]}
    />
  );
}

const styles = StyleSheet.create({
  bar: {
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 999,
    overflow: 'hidden',
  },
});
