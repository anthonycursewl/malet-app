/**
 * Entidades del módulo de suscripciones personales.
 *
 * Contrato API: `/subscriptions` con Bearer JWT. Las fechas del contrato son
 * date-only (`YYYY-MM-DD`), así que se interpretan en hora local para evitar
 * que un cobro cambie de día por la zona horaria.
 */

import { formatCurrency } from '../i18n/format';

export type BillingCycle = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export type SubscriptionStatus = 'active' | 'paused' | 'cancelled';

/** Categorías cerradas del contrato. El backend rechaza cualquier otra. */
export const SUBSCRIPTION_CATEGORY_VALUES = [
  'streaming',
  'software',
  'gym',
  'music',
  'cloud',
  'education',
  'other',
] as const;

export type SubscriptionCategory = (typeof SUBSCRIPTION_CATEGORY_VALUES)[number];

export interface SubscriptionCategoryOption {
  value: SubscriptionCategory;
  /** Nombre de icono de Feather (se valida/castea en la capa visual). */
  icon: string;
}

export const SUBSCRIPTION_CATEGORIES: SubscriptionCategoryOption[] = [
  { value: 'streaming', icon: 'film' },
  { value: 'software', icon: 'monitor' },
  { value: 'gym', icon: 'activity' },
  { value: 'music', icon: 'music' },
  { value: 'cloud', icon: 'cloud' },
  { value: 'education', icon: 'book-open' },
  { value: 'other', icon: 'grid' },
];

/** Valores antiguos de la app que ya no acepta el backend. */
const LEGACY_CATEGORY_ALIASES: Record<string, SubscriptionCategory> = {
  entertainment: 'streaming',
  health: 'gym',
  fitness: 'gym',
  utilities: 'software',
  shopping: 'other',
};

export const BILLING_CYCLES: BillingCycle[] = [
  'weekly',
  'monthly',
  'quarterly',
  'yearly',
];

export const SUBSCRIPTION_STATUSES: SubscriptionStatus[] = [
  'active',
  'paused',
  'cancelled',
];

/** Estado usado por el filtro del listado; `all` no es un estado persistido. */
export type SubscriptionStatusFilter = SubscriptionStatus | 'all';

export interface Subscription {
  id: string;
  name: string;
  category: string;
  plan: string | null;
  icon_url: string | null;
  amount: number;
  currency: string;
  billing_cycle: BillingCycle;
  billing_day: number;
  activation_date: string;
  next_charge_date: string;
  auto_renew: boolean;
  alert_days_before: number;
  status: SubscriptionStatus;
  notes: string | null;
  last_charged_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Elemento de `GET /subscriptions/upcoming`. */
export interface UpcomingSubscription extends Subscription {
  days_until: number;
}

/** Total normalizado de las suscripciones activas de una moneda. */
export interface SubscriptionCurrencyTotal {
  currency: string;
  amount: number;
  count: number;
}

export interface SubscriptionSummaryCounts {
  all: number;
  active: number;
  paused: number;
  cancelled: number;
}

/** Respuesta precomputada de `GET /subscriptions/summary`. */
export interface SubscriptionSummary {
  counts: SubscriptionSummaryCounts;
  monthly: SubscriptionCurrencyTotal[];
  yearly: SubscriptionCurrencyTotal[];
}

/** Payload de creación. En edición se envía el mismo objeto completo. */
export interface SubscriptionInput {
  name: string;
  category: string;
  plan?: string | null;
  icon_url?: string | null;
  amount: number;
  currency: string;
  billing_cycle: BillingCycle;
  billing_day: number;
  activation_date: string;
  next_charge_date: string;
  auto_renew: boolean;
  alert_days_before: number;
  status?: SubscriptionStatus;
  notes?: string | null;
}

/** Cambios parciales (pausar/activar, por ejemplo). */
export type SubscriptionUpdateInput = Partial<SubscriptionInput>;

/** Archivo local listo para subir como multipart. */
export interface SubscriptionIconFile {
  uri: string;
  name: string;
  type: string;
  /** En web, el `File` real del picker. */
  file?: Blob;
}

export const SUBSCRIPTION_MAX_ALERT_DAYS = 60;

// ---------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------

/** Interpreta `YYYY-MM-DD` como fecha local (no UTC). */
export function parseDateOnly(value?: string | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const date = new Date(year, month, day);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const fallback = new Date(value);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Serializa una fecha local a `YYYY-MM-DD`. */
export function toDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Días completos entre hoy y una fecha (negativo si ya pasó). */
export function daysUntil(
  target: string | Date | null | undefined,
  from: Date = new Date()
): number {
  if (!target) return 0;
  const date = typeof target === 'string' ? parseDateOnly(target) : target;
  if (!date) return 0;
  const diff = startOfDay(date).getTime() - startOfDay(from).getTime();
  return Math.round(diff / 86_400_000);
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/**
 * Suma un ciclo conservando el ancla del día de corte cuando el mes es más
 * corto (31 de enero + 1 mes → 28/29 de febrero, nunca marzo).
 */
export function addBillingCycle(
  date: Date,
  cycle: BillingCycle,
  count = 1,
  billingDay?: number
): Date {
  if (cycle === 'weekly') {
    const next = new Date(date);
    next.setDate(next.getDate() + 7 * count);
    return next;
  }

  const months = cycle === 'monthly' ? 1 : cycle === 'quarterly' ? 3 : 12;
  const desiredDay = billingDay ?? date.getDate();
  const totalMonths =
    date.getFullYear() * 12 + date.getMonth() + months * count;
  const year = Math.floor(totalMonths / 12);
  const month = ((totalMonths % 12) + 12) % 12;
  return new Date(year, month, Math.min(desiredDay, daysInMonth(year, month)));
}

/**
 * Próximo cobro sugerido: parte de la fecha de activación, avanza por ciclos
 * hasta alcanzar hoy y respeta el día de corte.
 */
export function suggestNextChargeDate(options: {
  activationDate: Date;
  cycle: BillingCycle;
  billingDay?: number;
  from?: Date;
}): Date {
  const anchor = startOfDay(options.activationDate);
  const limit = startOfDay(options.from ?? new Date());
  const desiredDay = options.billingDay ?? anchor.getDate();

  if (options.cycle === 'weekly') {
    const next = new Date(anchor);
    if (next < limit) {
      const diffDays = Math.ceil(
        (limit.getTime() - next.getTime()) / 86_400_000
      );
      const weeks = Math.ceil(diffDays / 7);
      next.setDate(next.getDate() + weeks * 7);
    }
    return next;
  }

  const months =
    options.cycle === 'monthly' ? 1 : options.cycle === 'quarterly' ? 3 : 12;
  const target = new Date(Math.max(anchor.getTime(), limit.getTime()));
  const startTotal = anchor.getFullYear() * 12 + anchor.getMonth();

  let total = startTotal;
  let candidate = buildMonthlyDate(total, desiredDay);
  // Guarda contra bucles por fechas inválidas extremas.
  for (let guard = 0; candidate < target && guard < 1200; guard += 1) {
    total += months;
    candidate = buildMonthlyDate(total, desiredDay);
  }
  return candidate;
}

function buildMonthlyDate(totalMonths: number, day: number): Date {
  const year = Math.floor(totalMonths / 12);
  const month = ((totalMonths % 12) + 12) % 12;
  return new Date(year, month, Math.min(day, daysInMonth(year, month)));
}

/** Fecha/hora del recordatorio: `next_charge_date - alert_days_before` a 09:00. */
export function reminderDateFor(
  subscription: Pick<
    Subscription,
    'next_charge_date' | 'alert_days_before' | 'status'
  >
): Date | null {
  if (subscription.status !== 'active') return null;
  const charge = parseDateOnly(subscription.next_charge_date);
  if (!charge) return null;
  const reminder = new Date(charge);
  const alertDays = Number.isFinite(subscription.alert_days_before)
    ? Math.max(0, subscription.alert_days_before)
    : 0;
  reminder.setDate(reminder.getDate() - alertDays);
  reminder.setHours(9, 0, 0, 0);
  return reminder;
}

/** ¿El aviso de esta suscripción ya está dentro de la ventana? */
export function isAlertDue(
  subscription: Pick<
    Subscription,
    'status' | 'next_charge_date' | 'alert_days_before'
  >,
  from: Date = new Date()
): boolean {
  if (subscription.status !== 'active') return false;
  const days = daysUntil(subscription.next_charge_date, from);
  return days <= subscription.alert_days_before;
}

// ---------------------------------------------------------------------------
// Presentación
// ---------------------------------------------------------------------------

export function getCategoryOption(
  category?: string | null
): SubscriptionCategoryOption {
  const normalized = (category ?? '').trim().toLowerCase();
  const value = LEGACY_CATEGORY_ALIASES[normalized] ?? normalized;
  return (
    SUBSCRIPTION_CATEGORIES.find((option) => option.value === value) ??
    SUBSCRIPTION_CATEGORIES[SUBSCRIPTION_CATEGORIES.length - 1]
  );
}

/** Devuelve el valor de categoría válido o `other`. */
export function normalizeCategory(category?: string | null): SubscriptionCategory {
  return getCategoryOption(category).value;
}

export function cycleLabelKey(cycle: BillingCycle): string {
  return `cycle.${cycle}`;
}

export function statusLabelKey(status: SubscriptionStatus): string {
  return `status.${status}`;
}

export function categoryLabelKey(category?: string | null): string {
  return `category.${getCategoryOption(category).value}`;
}

export function isEditableStatus(status: SubscriptionStatus): boolean {
  return status !== 'cancelled';
}

/**
 * Importe con la moneda del contrato. Si `Intl` no reconoce el código (por
 * ejemplo una moneda no ISO), cae a un formato simple en vez de romper la UI.
 */
export function formatSubscriptionAmount(
  amount: number,
  currency: string
): string {
  try {
    return formatCurrency(amount, currency || 'USD');
  } catch {
    return `${currency || 'USD'} ${amount.toFixed(2)}`;
  }
}
