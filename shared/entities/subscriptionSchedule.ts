/**
 * Proyección local de días de cobro para el calendario de suscripciones.
 *
 * Módulo puro (sin React Native ni i18n) para poder probarlo con Node.
 */

import type { BillingCycle } from './Subscription';

export interface BillingSchedule {
  billing_cycle: BillingCycle;
  billing_day?: number | null;
  activation_date?: string | null;
  next_charge_date?: string | null;
  status?: string | null;
}

const SCHEDULE_DAY_MS = 86_400_000;

function parseScheduleDate(value?: string | null): Date | null {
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

function formatScheduleDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function utcDayNumber(year: number, monthIndex: number, day: number): number {
  return Math.round(Date.UTC(year, monthIndex, day) / SCHEDULE_DAY_MS);
}

function localDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function scheduleDayKey(
  year: number,
  monthIndex: number,
  preferredDay: number
): { key: string; dayNumber: number } {
  const day = Math.min(
    Math.max(1, preferredDay),
    localDaysInMonth(year, monthIndex)
  );
  return {
    key: formatScheduleDate(new Date(year, monthIndex, day)),
    dayNumber: utcDayNumber(year, monthIndex, day),
  };
}

/**
 * Proyecta los días de cobro de una suscripción activa dentro de un mes local.
 * Usa `next_charge_date` como ancla del calendario y `billing_day` para el
 * ciclo mensual. Devuelve claves `YYYY-MM-DD`.
 */
export function billingDatesInMonth(
  schedule: BillingSchedule,
  year: number,
  monthIndex: number
): string[] {
  if (schedule.status && schedule.status !== 'active') return [];

  const anchor =
    parseScheduleDate(schedule.next_charge_date) ??
    parseScheduleDate(schedule.activation_date);
  if (!anchor) return [];

  const activation = parseScheduleDate(schedule.activation_date);
  const minDayNumber = activation
    ? utcDayNumber(
        activation.getFullYear(),
        activation.getMonth(),
        activation.getDate()
      )
    : null;

  const anchorYear = anchor.getFullYear();
  const anchorMonth = anchor.getMonth();
  const anchorDay = anchor.getDate();
  const monthDiff = (year - anchorYear) * 12 + (monthIndex - anchorMonth);

  const candidate = (preferredDay: number): string[] => {
    const { key, dayNumber } = scheduleDayKey(
      year,
      monthIndex,
      preferredDay
    );
    if (minDayNumber !== null && dayNumber < minDayNumber) return [];
    return [key];
  };

  switch (schedule.billing_cycle) {
    case 'monthly':
      return candidate(schedule.billing_day ?? anchorDay);
    case 'quarterly':
      return monthDiff % 3 === 0 ? candidate(anchorDay) : [];
    case 'yearly':
      return monthDiff % 12 === 0 ? candidate(anchorDay) : [];
    case 'weekly': {
      const anchorNumber = utcDayNumber(anchorYear, anchorMonth, anchorDay);
      const dates: string[] = [];
      const totalDays = localDaysInMonth(year, monthIndex);
      for (let day = 1; day <= totalDays; day += 1) {
        const dayNumber = utcDayNumber(year, monthIndex, day);
        if ((dayNumber - anchorNumber) % 7 !== 0) continue;
        if (minDayNumber !== null && dayNumber < minDayNumber) continue;
        dates.push(formatScheduleDate(new Date(year, monthIndex, day)));
      }
      return dates;
    }
  }
}
