import TagColorMark from '@/components/tags/TagColorMark';
import TagPaletteBar from '@/components/tags/TagPaletteBar';
import TextMalet from '@/components/TextMalet/TextMalet';
import React from 'react';
import { StyleSheet, View } from 'react-native';

/** Misma presentación que una etiqueta real de la lista. */
export default function TagPreview({
  name,
  color,
  palette,
  slug,
}: {
  name: string;
  color?: string | null;
  palette?: string[];
  slug?: string;
}) {
  const displayName = name.startsWith('#')
    ? name.toLowerCase()
    : `#${name.toLowerCase()}`;
  const mainColor = color || '#999';
  const colors = palette?.length
    ? [mainColor, ...palette]
    : [];

  return (
    <View style={styles.info}>
      <TagColorMark color={mainColor} size={18} />
      <View style={styles.body}>
        <TextMalet style={styles.name}>{displayName}</TextMalet>
        <View style={styles.meta}>
          {slug ? <TextMalet style={styles.slug}>{slug}</TextMalet> : null}
          {colors.length > 0 ? (
            <TagPaletteBar colors={colors} width={54} height={6} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  info: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  body: {
    flex: 1,
  },
  name: {
    fontFamily: 'monospace',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: '#0f172a',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  slug: {
    fontSize: 11,
    color: '#94a3b8',
  },
});
