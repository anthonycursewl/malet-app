import i18n from '@/shared/i18n';
import {
  formatDate,
  formatNumber,
  formatPercent,
  getFormatLocale,
} from '@/shared/i18n/format';
import { parseDateKey } from './range';

const DEVICE_KEYS: Record<string, string> = {
  mobile: 'mobile',
  tablet: 'tablet',
  desktop: 'desktop',
  smarttv: 'tv',
  tv: 'tv',
  console: 'console',
  bot: 'bot',
  unknown: 'unknown',
};

const EVENT_KEYS: Record<string, string> = {
  click: 'click',
  view: 'view',
  scroll: 'scroll',
  copy: 'copy',
  share: 'share',
  download: 'download',
  link: 'link',
  toggle: 'toggle',
};

const REASON_KEYS: Record<string, string> = {
  tor: 'tor',
  proxy: 'proxy',
  vpn: 'vpn',
  datacenter: 'datacenter',
  residential_proxy: 'residentialProxy',
  crawler: 'crawler',
  abuseipdb: 'abuseipdb',
  fraud_score: 'fraudScore',
  honeypot: 'honeypot',
  no_js: 'noJs',
  ua_mismatch: 'uaMismatch',
  no_accept_language: 'noAcceptLanguage',
  velocity_ip: 'velocityIp',
  crawl_pattern: 'crawlPattern',
  duplicate_events: 'duplicateEvents',
};

/** Entero localizado; `—` cuando no hay dato. */
export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  return formatNumber(Math.round(value));
}

/** Etiqueta corta para los ejes de la gráfica. */
export function formatCompactCount(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) < 1_000) return formatCount(value);
  if (Math.abs(value) < 1_000_000) {
    return `${formatNumber(value / 1_000, {
      maximumFractionDigits: 1,
    })} ${i18n.t('notes:analytics.compactThousand')}`;
  }
  return `${formatNumber(value / 1_000_000, {
    maximumFractionDigits: 1,
  })} M`;
}

/**
 * Duración legible: `2m 14s`, `45s`, `1h 5m`.
 * Los valores nulos o inválidos se muestran como `—`.
 */
export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) {
    return '—';
  }

  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds === 0) return '0s';
  if (totalSeconds < 60) return `${totalSeconds}s`;

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes < 60) {
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}

/** Etiqueta del eje X: `1 nov`. */
export function formatDayTick(dateKey: string): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  return formatDate(date, { day: 'numeric', month: 'short' }).replace('.', '');
}

/** Etiqueta larga para el pico: `lun, 1 nov`. */
export function formatDayLong(dateKey: string): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  return formatDate(date, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).replace(/\./g, '');
}

/** Rango inclusivo legible: `1 nov 2026 – 30 nov 2026`. */
export function formatRangeLabel(from: string, to: string): string {
  const fromDate = parseDateKey(from);
  const toDate = parseDateKey(to);

  if (!fromDate || !toDate) return `${from} – ${to}`;

  const formatter = (date: Date) =>
    formatDate(date, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  return `${formatter(fromDate)} – ${formatter(toDate)}`;
}

/** Fecha y hora local de una visita; `—` si la fecha es inválida. */
export function formatVisitTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleString(getFormatLocale(), {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' as const }),
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Profundidad de scroll como porcentaje. */
export function formatScrollDepth(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  return formatPercent(value / 100);
}

export function formatDevice(value: string | null | undefined): string {
  if (!value) return '—';
  const key = DEVICE_KEYS[value.toLowerCase()];
  return key ? i18n.t(`notes:analytics.devices.${key}`) : value;
}

export function formatEventLabel(type: string, target: string | null): string {
  const key = EVENT_KEYS[type.toLowerCase()];
  const label = key ? i18n.t(`notes:analytics.events.${key}`) : type;
  return target ? `${label} · ${target}` : label;
}

export function formatReason(key: string): string {
  const mapped = REASON_KEYS[key];
  return mapped
    ? i18n.t(`notes:analytics.reasons.${mapped}`)
    : key.replace(/_/g, ' ');
}

/** Host + ruta del referrer, sin protocolo ni `www`. */
export function formatReferrer(value: string | null | undefined): string {
  if (!value) return '—';

  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./i, '');
    const path = url.pathname === '/' ? '' : url.pathname;
    return `${host}${path}`;
  } catch {
    return value;
  }
}
