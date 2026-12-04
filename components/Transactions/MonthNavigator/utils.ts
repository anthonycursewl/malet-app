export const MONTH_NAMES = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
] as const;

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
    return `${MONTH_NAMES[month.getMonth()]} ${month.getFullYear()}`;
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
