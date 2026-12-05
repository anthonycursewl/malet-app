import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { getCategoryOption } from '@/shared/entities/Subscription';

interface SubscriptionIconProps {
  uri?: string | null;
  category?: string | null;
  size?: number;
}

/** Icono cuadrado monocromo: imagen subida o icono de la categoría. */
export default function SubscriptionIcon({
  uri,
  category,
  size = 44,
}: SubscriptionIconProps) {
  const radius = Math.round(size * 0.28);
  const option = getCategoryOption(category);

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: radius }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: radius },
      ]}
    >
      <Feather
        name={option.icon as React.ComponentProps<typeof Feather>['name']}
        size={Math.round(size * 0.46)}
        color="#334155"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
});
