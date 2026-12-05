import { formatDate } from '@/shared/i18n/format';

/**
 * Nombres de mes en el idioma activo, con inicial mayúscula.
 * Se calculan al llamar para que respeten un cambio de idioma.
 */
export function getMonthNames(): string[] {
    return Array.from({ length: 12 }, (_, index) => {
        const label = formatDate(new Date(2020, index, 1), { month: 'long' });
        return label.charAt(0).toUpperCase() + label.slice(1);
    });
}

export interface MonthBounds {
    start: Date;
    end: Date;
    startISO: string;
    endISO: string;
}

/** Primer día del mes a las 00:00:00.000 hora local. */
export function startOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** Mes actual (día 1) en hora local. */
export function getCurrentMonthStart(): Date {
    return startOfMonth(new Date());
}

/**
 * Rango completo del mes en hora local:
 * - inicio: día 1 a las 00:00:00.000
 * - fin: último día a las 23:59:59.999
 */
export function getMonthBounds(month: Date): MonthBounds {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const start = new Date(year, monthIndex, 1, 0, 0, 0, 0);
    const end = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);

    return {
        start,
        end,
        startISO: start.toISOString(),
        endISO: end.toISOString(),
    };
}

export function getMonthLabel(month: Date): string {
    const name = formatDate(month, { month: 'long' });
    const capitalized = name.charAt(0).toUpperCase() + name.slice(1);
    return `${capitalized} ${month.getFullYear()}`;
}

export function isSameMonth(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function isFutureMonth(month: Date, maxMonth: Date): boolean {
    const year = month.getFullYear();
    const maxYear = maxMonth.getFullYear();
    if (year !== maxYear) return year > maxYear;
    return month.getMonth() > maxMonth.getMonth();
}

export function addMonths(month: Date, delta: number): Date {
    return new Date(month.getFullYear(), month.getMonth() + delta, 1);
}
