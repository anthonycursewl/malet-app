import { parseDateKey } from './range';

const DEVICE_LABELS: Record<string, string> = {
  mobile: 'Móvil',
  tablet: 'Tablet',
  desktop: 'Escritorio',
  smarttv: 'TV',
  tv: 'TV',
  console: 'Consola',
  bot: 'Bot',
  unknown: 'Desconocido',
};

const EVENT_LABELS: Record<string, string> = {
  click: 'Clic',
  view: 'Vista',
  scroll: 'Scroll',
  copy: 'Copiar',
  share: 'Compartir',
  download: 'Descarga',
  link: 'Enlace',
  toggle: 'Alternar',
};

const REASON_LABELS: Record<string, string> = {
  tor: 'Tor',
  proxy: 'Proxy',
  vpn: 'VPN',
  datacenter: 'Datacenter',
  residential_proxy: 'Proxy residencial',
  crawler: 'Crawler',
  abuseipdb: 'AbuseIPDB',
  fraud_score: 'Score de fraude',
  honeypot: 'Honeypot',
  no_js: 'Sin JS',
  ua_mismatch: 'UA incoherente',
  no_accept_language: 'Sin idioma',
  velocity_ip: 'Velocidad por IP',
  crawl_pattern: 'Patrón de scraping',
  duplicate_events: 'Eventos duplicados',
};

/** Entero en español; `—` cuando no hay dato. */
export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  return Math.round(value).toLocaleString('es-VE');
}

/** Etiqueta corta para los ejes de la gráfica. */
export function formatCompactCount(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) < 1_000) return formatCount(value);
  if (Math.abs(value) < 1_000_000) {
    return `${(value / 1_000).toFixed(1).replace('.', ',')} mil`;
  }
  return `${(value / 1_000_000).toFixed(1).replace('.', ',')} M`;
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

  return date
    .toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })
    .replace('.', '');
}

/** Etiqueta larga para el pico: `lun, 1 nov`. */
export function formatDayLong(dateKey: string): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  return date
    .toLocaleDateString('es-VE', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })
    .replace(/\./g, '');
}

/** Rango inclusivo legible: `1 nov 2026 – 30 nov 2026`. */
export function formatRangeLabel(from: string, to: string): string {
  const fromDate = parseDateKey(from);
  const toDate = parseDateKey(to);

  if (!fromDate || !toDate) return `${from} – ${to}`;

  const formatter = (date: Date) =>
    date.toLocaleDateString('es-VE', {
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
  return date.toLocaleString('es-VE', {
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

  return `${Math.round(value)}%`;
}

export function formatDevice(value: string | null | undefined): string {
  if (!value) return '—';
  return DEVICE_LABELS[value.toLowerCase()] ?? value;
}

export function formatEventLabel(type: string, target: string | null): string {
  const label = EVENT_LABELS[type.toLowerCase()] ?? type;
  return target ? `${label} · ${target}` : label;
}

export function formatReason(key: string): string {
  return REASON_LABELS[key] ?? key.replace(/_/g, ' ');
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
