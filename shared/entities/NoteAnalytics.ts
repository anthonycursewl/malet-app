/** Totales agregados del rango consultado. */
export interface NoteAnalyticsTotals {
  views: number;
  uniqueVisitors: number;
  sessions: number;
  avgDurationMs: number;
  medianDurationMs: number;
  events: number;
}

/** Visitas y visitantes de un día (`YYYY-MM-DD`). */
export interface NoteAnalyticsDay {
  date: string;
  views: number;
  visitors: number;
}

/** Conteo agrupado por una clave (dispositivo, país, etc.). */
export interface NoteAnalyticsCount {
  key: string;
  count: number;
}

/** Conteo de eventos interactivos registrados en la nota. */
export interface NoteAnalyticsEventCount {
  type: string;
  target: string | null;
  count: number;
}

/** Calidad del tráfico calculada por el motor de riesgo. */
export interface NoteAnalyticsQuality {
  validViews: number;
  discardedViews: number;
  suspiciousViews: number;
  botViews: number;
  topReasons: NoteAnalyticsCount[];
}

/** Una visita reciente tal como la devuelve el backend. */
export interface NoteAnalyticsRecentVisit {
  viewedAt: string;
  country: string | null;
  region: string | null;
  city: string | null;
  deviceType: string | null;
  browser: string | null;
  os: string | null;
  isp: string | null;
  asn: string | null;
  ip: string | null;
  durationMs: number | null;
  scrollDepth: number | null;
  referrer: string | null;
}

/** Respuesta completa de `GET /notes/:id/analytics`. */
export interface NoteAnalytics {
  totals: NoteAnalyticsTotals;
  byDay: NoteAnalyticsDay[];
  quality: NoteAnalyticsQuality;
  devices: NoteAnalyticsCount[];
  browsers: NoteAnalyticsCount[];
  os: NoteAnalyticsCount[];
  countries: NoteAnalyticsCount[];
  isps: NoteAnalyticsCount[];
  asns: NoteAnalyticsCount[];
  referrers: NoteAnalyticsCount[];
  topEvents: NoteAnalyticsEventCount[];
  recent: NoteAnalyticsRecentVisit[];
}

/** Item ya etiquetado que consumen las tarjetas de desglose. */
export interface NoteAnalyticsBreakdownItem {
  id: string;
  label: string;
  count: number;
}
