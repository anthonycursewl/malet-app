import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import {
  formatSubscriptionAmount,
  parseDateOnly,
  reminderDateFor,
  Subscription,
} from '../../entities/Subscription';
import i18n from '../../i18n';
import { formatDate } from '../../i18n/format';

/**
 * Recordatorios locales best-effort de suscripciones.
 *
 * No deben romper la app: si no hay permiso, la plataforma no soporta
 * notificaciones o la programación falla, se ignora en silencio. El banner
 * dentro de la app sigue funcionando como respaldo.
 */

const CHANNEL_ID = 'subscriptions';
const IDENTIFIER_PREFIX = 'malet-subscription-';
const REMINDER_HOUR = 9;

let handlerConfigured = false;
let channelConfigured = false;
let permissionRequested = false;

const identifierFor = (subscriptionId: string): string =>
  `${IDENTIFIER_PREFIX}${subscriptionId}`;

function configureHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Plataforma sin soporte: el resto del flujo continúa.
  }
}

async function ensureChannel(): Promise<void> {
  if (channelConfigured || Platform.OS !== 'android') return;
  channelConfigured = true;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: i18n.t('subscriptions:notifications.channelName'),
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#111111',
      vibrationPattern: [0, 180],
    });
  } catch {
    // Sin canal no se muestran en Android 8+; el banner in-app sigue vigente.
  }
}

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    if (permissionRequested) return false;
    permissionRequested = true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

/** Cancela el recordatorio de una suscripción concreta (borrada o pausada). */
export async function cancelSubscriptionNotification(
  subscriptionId: string
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(
      identifierFor(subscriptionId)
    );
  } catch {
    // No había nada programado.
  }
}

/**
 * Sincroniza todos los recordatorios: cancela los que ya no aplican y
 * reprograma los activos con fecha futura. Una sola pasada por carga/edición.
 */
export async function syncSubscriptionNotifications(
  subscriptions: Subscription[]
): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    configureHandler();
    const granted = await ensurePermission();
    if (!granted) return;
    await ensureChannel();

    const now = Date.now();
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const existing = new Set(
      scheduled
        .map((request) => request.identifier)
        .filter((identifier) => identifier.startsWith(IDENTIFIER_PREFIX))
    );

    const wanted = new Set<string>();

    for (const subscription of subscriptions) {
      const identifier = identifierFor(subscription.id);
      const reminder = reminderDateFor(subscription);
      const shouldSchedule =
        subscription.status === 'active' &&
        reminder !== null &&
        reminder.getTime() > now;

      if (!shouldSchedule) continue;
      wanted.add(identifier);

      // Reprograma siempre: la fecha de cobro o los días de aviso cambian.
      if (existing.has(identifier)) {
        try {
          await Notifications.cancelScheduledNotificationAsync(identifier);
        } catch {
          // Continúa con la programación nueva.
        }
      }

      const chargeDate = parseDateOnly(subscription.next_charge_date);
      const dateLabel = chargeDate ? formatDate(chargeDate) : '';
      const amountLabel = formatSubscriptionAmount(
        subscription.amount,
        subscription.currency
      );

      try {
        await Notifications.scheduleNotificationAsync({
          identifier,
          content: {
            title: i18n.t('subscriptions:notifications.title', {
              name: subscription.name,
            }),
            body: i18n.t('subscriptions:notifications.body', {
              amount: amountLabel,
              date: dateLabel,
            }),
            data: { subscriptionId: subscription.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder,
            channelId: CHANNEL_ID,
          },
        });
      } catch {
        // Dispositivo sin soporte o límite de notificaciones agotado.
      }
    }

    // Cancela recordatorios huérfanos (suscripción eliminada o ya no activa).
    for (const identifier of existing) {
      if (wanted.has(identifier)) continue;
      try {
        await Notifications.cancelScheduledNotificationAsync(identifier);
      } catch {
        // Nada que hacer.
      }
    }
  } catch {
    // La sincronización nunca debe bloquear la lista.
  }
}

/** Borra todos los recordatorios del módulo (por ejemplo al cerrar sesión). */
export async function cancelAllSubscriptionNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((request) =>
          request.identifier.startsWith(IDENTIFIER_PREFIX)
        )
        .map((request) =>
          Notifications.cancelScheduledNotificationAsync(request.identifier)
        )
    );
  } catch {
    // Best-effort.
  }
}

/** Expuesto para tests/ajustes visuales: hora local del recordatorio. */
export const SUBSCRIPTION_REMINDER_HOUR = REMINDER_HOUR;
