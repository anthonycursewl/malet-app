import i18n from './index';

type DateInput = Date | string | number | null | undefined;

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Locale de formato: `es-VE` para español y `en-US` para inglés. */
export function getFormatLocale(language?: string): string {
  const lng = language ?? i18n.language;
  return lng?.toLowerCase().startsWith('es') ? 'es-VE' : 'en-US';
}

export function formatDate(
  value: DateInput,
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }
): string {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleDateString(getFormatLocale(), options);
}

export function formatDateLong(value: DateInput): string {
  return formatDate(value, {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function formatTime(
  value: DateInput,
  options: Intl.DateTimeFormatOptions = {}
): string {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleTimeString(getFormatLocale(), options);
}

export function formatDateTime(value: DateInput): string {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleString(getFormatLocale(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatNumber(
  value: number,
  options?: Intl.NumberFormatOptions
): string {
  if (!Number.isFinite(value)) return '';
  return new Intl.NumberFormat(getFormatLocale(), options).format(value);
}

export function formatCurrency(
  value: number,
  currency = 'USD',
  options?: Intl.NumberFormatOptions
): string {
  if (!Number.isFinite(value)) return '';
  return new Intl.NumberFormat(getFormatLocale(), {
    style: 'currency',
    currency,
    ...options,
  }).format(value);
}

/** `value` se expresa como fracción (0.42 → 42 %). */
export function formatPercent(
  value: number,
  options?: Intl.NumberFormatOptions
): string {
  if (!Number.isFinite(value)) return '';
  return new Intl.NumberFormat(getFormatLocale(), {
    style: 'percent',
    maximumFractionDigits: 0,
    ...options,
  }).format(value);
}

/** Une una lista con la conjunción natural de cada idioma. */
export function formatList(items: string[]): string {
  const clean = items.filter((item) => item.trim().length > 0);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0];

  try {
    return new Intl.ListFormat(getFormatLocale(), {
      style: 'long',
      type: 'conjunction',
    }).format(clean);
  } catch {
    const head = clean.slice(0, -1).join(', ');
    const conjunction = getFormatLocale().startsWith('es') ? ' y ' : ' and ';
    return `${head}${conjunction}${clean[clean.length - 1]}`;
  }
}

/**
 * Fecha humana para notas: hora si es hoy, "Ayer" si fue ayer y fecha corta
 * en el resto de casos (con año solo cuando no es el año actual).
 */
export function formatNoteDate(value: DateInput): string {
  const date = toDate(value);
  if (!date) return '';

  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return formatTime(date, { hour: '2-digit', minute: '2-digit' });
  }

  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return i18n.t('common:dates.yesterday');
  }

  return formatDate(date, {
    day: '2-digit',
    month: 'short',
    ...(date.getFullYear() !== now.getFullYear()
      ? { year: 'numeric' as const }
      : {}),
  });
}
