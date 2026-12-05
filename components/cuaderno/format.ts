import i18n from '@/shared/i18n';
import { formatDate, formatNumber, formatTime } from '@/shared/i18n/format';
import { SalesDatePreset, SeriesPeriod, StoreCurrency } from '@/shared/entities/SalesModule';
import { useToastStore } from '@/shared/stores/useToastStore';

/** Formato monetario en la moneda de la tienda: "Bs 1.234,56" / "Bs 1,234.56". */
export const formatMoney = (value: number, currency: StoreCurrency = 'Bs'): string =>
    `${currency} ${formatNumber(Number(value ?? 0), {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

/** Formato compacto para ejes de gráficos. */
export const formatMoneyCompact = (value: number, currency: StoreCurrency = 'Bs'): string => {
    const v = Number(value ?? 0);
    const abs = Math.abs(v);
    if (abs >= 1_000_000) {
        return `${currency} ${formatNumber(v / 1_000_000, { maximumFractionDigits: 1 })}M`;
    }
    if (abs >= 10_000) {
        return `${currency} ${formatNumber(v / 1000, { maximumFractionDigits: 1 })}K`;
    }
    return formatMoney(v, currency);
};

/** Moneda de la tienda actual (los montos siempre se muestran en ella, sin conversión). */
export const currencyOf = (
    store: { currency?: StoreCurrency } | null | undefined
): StoreCurrency => store?.currency ?? 'Bs';

/** Fecha/hora corta de una venta: "23 sep · 14:35". */
export const formatSaleDate = (iso?: string): string => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const day = formatDate(d, { day: '2-digit', month: 'short' });
    const time = formatTime(d, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });
    return `${day} · ${time}`;
};

/** Fecha corta tipo picker: "23/09/2026". */
export const formatDateShort = (d: Date): string =>
    formatDate(d, { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Etiqueta de bucket de la serie según el periodo. */
export const formatBucketLabel = (bucket: string, period: SeriesPeriod): string => {
    const d = new Date(bucket);
    if (Number.isNaN(d.getTime())) return '';
    if (period === 'month') return formatDate(d, { month: 'short' });
    return formatDate(d, { day: '2-digit', month: '2-digit' });
};

/** 'YYYY-MM-DD' en zona horaria local (un `to` date-only incluye todo el día). */
export const toISODate = (d: Date): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Segundos restantes hasta una fecha (mínimo 0). */
export const secondsUntil = (iso?: string): number => {
    if (!iso) return 0;
    const ms = new Date(iso).getTime() - Date.now();
    return Math.max(0, Math.ceil(ms / 1000));
};

/** Chips de rango predefinidos del contrato. */
export const PRESET_OPTIONS: { value: SalesDatePreset; labelKey: string }[] = [
    { value: 'today', labelKey: 'filters.presets.today' },
    { value: 'yesterday', labelKey: 'filters.presets.yesterday' },
    { value: 'this_week', labelKey: 'filters.presets.thisWeek' },
    { value: 'last_week', labelKey: 'filters.presets.lastWeek' },
    { value: 'this_month', labelKey: 'filters.presets.thisMonth' },
    { value: 'last_month', labelKey: 'filters.presets.lastMonth' },
    { value: 'last_7_days', labelKey: 'filters.presets.last7Days' },
    { value: 'last_30_days', labelKey: 'filters.presets.last30Days' },
    { value: 'this_year', labelKey: 'filters.presets.thisYear' },
];

/** Toast informativo/error (patrón de feedback de la app). */
export const notify = (type: 'success' | 'error' | 'info', message: string): void => {
    useToastStore.getState().add({ type, message, duration: 3000 });
};

/** Toast de éxito con acción "Deshacer" (para soft-deletes). */
export const notifyUndo = (message: string, onUndo: () => void): void => {
    useToastStore.getState().add({
        type: 'success',
        message,
        duration: 5000,
        actionLabel: i18n.t('sales:common.undo'),
        onAction: onUndo,
    });
};
