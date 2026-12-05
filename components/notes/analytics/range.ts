import { NoteAnalyticsDay } from '@/shared/entities/NoteAnalytics';
import i18n from '@/shared/i18n';

/** Tope que valida el backend y que replicamos en el formulario. */
export const NOTE_ANALYTICS_MAX_DAYS = 365;

/** Rango inicial de la analítica. */
export const NOTE_ANALYTICS_DEFAULT_DAYS = 30;

export const NOTE_ANALYTICS_PRESETS = [7, 30, 90] as const;

export type NoteAnalyticsPreset = (typeof NOTE_ANALYTICS_PRESETS)[number] | 'custom';

export interface AnalyticsRange {
  /** `YYYY-MM-DD`, inclusivo. */
  from: string;
  /** `YYYY-MM-DD`, inclusivo. */
  to: string;
}

export type AnalyticsRangeValidation =
  | { ok: true; range: AnalyticsRange }
  | { ok: false; message: string };

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Fecha local en formato `YYYY-MM-DD` (sin pasar por UTC). */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Convierte `YYYY-MM-DD` en fecha local; rechaza fechas imposibles. */
export function parseDateKey(value: string): Date | null {
  const match = DATE_KEY_PATTERN.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function addDays(value: string, days: number): string {
  const date = parseDateKey(value);
  if (!date) return value;

  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** Rango inclusivo de los últimos `days` días, terminando hoy. */
export function presetRange(days: number, to = todayKey()): AnalyticsRange {
  const safeDays = Math.min(
    NOTE_ANALYTICS_MAX_DAYS,
    Math.max(1, Math.trunc(days))
  );

  return { from: addDays(to, -(safeDays - 1)), to };
}

/** Cantidad de días de un rango inclusivo; `0` si es inválido. */
export function rangeDayCount(range: AnalyticsRange): number {
  const from = parseDateKey(range.from);
  const to = parseDateKey(range.to);
  if (!from || !to) return 0;

  return Math.round((to.getTime() - from.getTime()) / DAY_MS) + 1;
}

/** Días del rango, de `from` a `to`, ambos incluidos. */
export function eachDay(range: AnalyticsRange): string[] {
  const from = parseDateKey(range.from);
  const to = parseDateKey(range.to);
  if (!from || !to || from > to) return [];

  const days: string[] = [];
  const cursor = new Date(from);
  const limit = NOTE_ANALYTICS_MAX_DAYS + 1;

  while (cursor <= to && days.length < limit) {
    days.push(toDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return days;
}

/** Valida `from <= to`, sin futuro y con un máximo de 365 días. */
export function validateAnalyticsRange(
  from: string,
  to: string,
  today = todayKey()
): AnalyticsRangeValidation {
  const fromDate = parseDateKey(from);
  const toDate = parseDateKey(to);

  if (!fromDate) return { ok: false, message: i18n.t('notes:analytics.range.invalidFrom') };
  if (!toDate) return { ok: false, message: i18n.t('notes:analytics.range.invalidTo') };

  const todayDate = parseDateKey(today) ?? new Date();

  if (fromDate > toDate) {
    return {
      ok: false,
      message: i18n.t('notes:analytics.range.fromAfterTo'),
    };
  }

  if (toDate > todayDate) {
    return {
      ok: false,
      message: i18n.t('notes:analytics.range.future'),
    };
  }

  if (rangeDayCount({ from, to }) > NOTE_ANALYTICS_MAX_DAYS) {
    return {
      ok: false,
      message: i18n.t('notes:analytics.range.maxDays', {
        max: NOTE_ANALYTICS_MAX_DAYS,
      }),
    };
  }

  return { ok: true, range: { from, to } };
}

/**
 * Completa la serie diaria con ceros para los días sin visitas.
 * Así el gráfico conserva la escala temporal aunque el backend omita días.
 */
export function fillDailySeries(
  byDay: NoteAnalyticsDay[],
  range: AnalyticsRange
): NoteAnalyticsDay[] {
  const grouped = new Map<string, NoteAnalyticsDay>();

  for (const day of byDay) {
    if (!parseDateKey(day.date)) continue;
    const current = grouped.get(day.date);
    if (current) {
      current.views += day.views;
      current.visitors += day.visitors;
    } else {
      grouped.set(day.date, { ...day });
    }
  }

  return eachDay(range).map(
    (date) => grouped.get(date) ?? { date, views: 0, visitors: 0 }
  );
}
