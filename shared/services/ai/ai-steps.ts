import type {
  AgentStep,
  AgentStepKind,
  AgentStepResult,
  AgentStepStatus,
  AiRunServerStep,
} from './ai.types';

export type AiLocale = 'es' | 'en';

const TOOL_LABELS: Record<string, Record<AiLocale, string>> = {
  get_accounts: { es: 'Cuentas', en: 'Accounts' },
  get_subscriptions: { es: 'Suscripciones', en: 'Subscriptions' },
  get_upcoming_charges: { es: 'Próximos cobros', en: 'Upcoming charges' },
  search_notes: { es: 'Notas', en: 'Notes' },
};

export function toolLabel(name: string, locale: AiLocale = 'es'): string {
  return TOOL_LABELS[name]?.[locale] ?? name;
}

export function aiCopy(locale: AiLocale = 'es') {
  return locale === 'en'
    ? {
        reasoning: 'Reasoning',
        running: 'Running…',
        done: 'Done',
        toolFailed: 'The tool failed',
        approvalRequired: 'Needs your confirmation',
        approved: 'Approved',
        rejected: 'Rejected',
        cancelled: 'The run was cancelled.',
        failed: 'The agent could not complete the task.',
      }
    : {
        reasoning: 'Razonando',
        running: 'Ejecutando…',
        done: 'Listo',
        toolFailed: 'La tool falló',
        approvalRequired: 'Requiere tu confirmación',
        approved: 'Aprobado',
        rejected: 'Rechazado',
        cancelled: 'La corrida fue cancelada.',
        failed: 'El agente no pudo completar la tarea.',
      };
}

export function toStepResult(output: unknown): AgentStepResult | undefined {
  if (output === null || output === undefined) return undefined;

  if (Array.isArray(output)) {
    if (output.length === 0) return undefined;
    if (output.every((item) => typeof item === 'string')) {
      return { chips: output.slice(0, 6) as string[] };
    }
    return {
      rows: output.slice(0, 4).map((item, index) => ({
        label:
          typeof item === 'object' && item !== null
            ? String(
                (item as Record<string, unknown>).name ??
                  (item as Record<string, unknown>).title ??
                  `Resultado ${index + 1}`
              )
            : `Resultado ${index + 1}`,
        value: summarizeValue(
          typeof item === 'object' && item !== null
            ? (item as Record<string, unknown>).value ??
                (item as Record<string, unknown>).amount ??
                item
            : item
        ),
      })),
    };
  }

  if (typeof output === 'object') {
    const entries = Object.entries(output as Record<string, unknown>).slice(
      0,
      4
    );
    if (entries.length === 0) return undefined;
    return {
      rows: entries.map(([label, value]) => ({
        label,
        value: summarizeValue(value),
      })),
    };
  }

  return { note: String(output) };
}

function summarizeValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'string') {
    return value.length > 60 ? `${value.slice(0, 57)}…` : value;
  }
  if (Array.isArray(value)) return `${value.length} elementos`;
  if (typeof value === 'object') return 'Ver detalle';
  return String(value);
}

/** Texto legible (JSON bonito) para el detalle expandible de un paso. */
export function formatStepPayload(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

/** Convierte `next_charge_date` en `Next charge date` para las aprobaciones. */
export function humanizeKey(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim();
  if (!spaced) return key;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Formatea el valor de un argumento de aprobación sin mostrar JSON crudo. */
export function formatArgumentValue(
  value: unknown,
  locale: AiLocale = 'es'
): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') {
    return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-ES').format(
      value
    );
  }
  if (typeof value === 'boolean') {
    return value
      ? locale === 'en'
        ? 'Yes'
        : 'Sí'
      : locale === 'en'
        ? 'No'
        : 'No';
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return '—';
    return value
      .slice(0, 5)
      .map((item) => formatArgumentValue(item, locale))
      .join(', ');
  }
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function normalizeStatus(status: string | undefined): AgentStepStatus {
  if (status === 'error' || status === 'failed') return 'error';
  if (status === 'running') return 'running';
  if (status === 'pending') return 'pending';
  return 'done';
}

/**
 * Normaliza los pasos que envía el backend (`HarnessToolStep[]`) al formato
 * de UI (`AgentStep`). También acepta pasos que ya vienen en formato UI.
 */
export function normalizeServerSteps(
  steps: unknown,
  idPrefix: string,
  locale: AiLocale = 'es'
): AgentStep[] {
  if (!Array.isArray(steps)) return [];
  const copy = aiCopy(locale);

  return steps.map((raw, index) => {
    const value = (raw ?? {}) as Partial<AiRunServerStep> & {
      id?: string;
      kind?: string;
      label?: string;
      detail?: string;
    };
    const failed = value.status === 'error' || value.status === 'failed';
    const kind: AgentStepKind =
      value.kind === 'thinking' ||
      value.kind === 'tool' ||
      value.kind === 'context' ||
      value.kind === 'action'
        ? value.kind
        : 'tool';
    const name = value.name ?? value.label ?? 'Tool';

    const step: AgentStep = {
      id: value.id ?? `${idPrefix}_step_${index}`,
      kind,
      label: value.label ?? toolLabel(name, locale),
      detail:
        value.detail ??
        (failed ? value.error ?? copy.toolFailed : copy.done),
      status: normalizeStatus(value.status),
      durationMs: value.durationMs,
      result: toStepResult(value.output),
    };
    if (value.input !== undefined) step.input = value.input;
    if (value.output !== undefined) step.output = value.output;
    return step;
  });
}
