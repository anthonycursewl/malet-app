import React from 'react';
import { StyleSheet, View } from 'react-native';

import TextMalet from '@/components/TextMalet/TextMalet';
import { SubscriptionStatus, statusLabelKey } from '@/shared/entities/Subscription';
import { useTranslation } from 'react-i18next';

interface SubscriptionStatusBadgeProps {
  status: SubscriptionStatus;
}

/** Etiqueta de estado en escala de grises (activa, pausada o cancelada). */
export default function SubscriptionStatusBadge({
  status,
}: SubscriptionStatusBadgeProps) {
  const { t } = useTranslation('subscriptions');

  return (
    <View
      style={[
        styles.badge,
        status === 'active' && styles.badgeActive,
        status === 'paused' && styles.badgePaused,
        status === 'cancelled' && styles.badgeCancelled,
      ]}
    >
      <TextMalet style={[styles.text, status === 'active' && styles.textActive]}>
        {t(statusLabelKey(status))}
      </TextMalet>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeActive: {
    borderColor: '#111111',
    backgroundColor: '#111111',
  },
  badgePaused: {
    borderColor: '#a1a1aa',
    backgroundColor: '#f4f4f5',
  },
  badgeCancelled: {
    borderColor: '#d4d4d8',
    backgroundColor: '#ffffff',
  },
  text: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#111111',
  },
  textActive: {
    color: '#ffffff',
  },
});
