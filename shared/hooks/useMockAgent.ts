import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AgentProposal,
  AgentStep,
  AgentStepKind,
  AgentStepResult,
  AgentStepResultRow,
  ChatMessage,
} from '@/shared/services/ai/ai.types';

export interface MockAgentContext {
  language: 'es' | 'en';
  userName?: string | null;
  accountName?: string | null;
  balance?: string | null;
  accounts: number;
  activeSubscriptions: number;
  subscriptions: {
    name: string;
    amount: number;
    currency: string;
    next_charge_date?: string | null;
  }[];
  upcoming: {
    name: string;
    amount: number;
    currency: string;
    next_charge_date: string;
  }[];
  notes: number;
  noteTitles: string[];
  tags: number;
  tagNames: string[];
}

export type MockScenarioId =
  | 'general'
  | 'finance'
  | 'subscriptions'
  | 'notes'
  | 'tags'
  | 'action'
  | 'error'
  | 'deep';

export interface MockScenario {
  id: MockScenarioId;
  label: string;
  description: string;
  prompt: string;
}

interface MockStepDefinition {
  kind: AgentStepKind;
  label: string;
  detail: string;
  durationMs: number;
  status?: 'done' | 'error';
  result?: AgentStepResult;
}

interface MockScenarioDefinition {
  steps: MockStepDefinition[];
  answer: string;
  proposal?: AgentProposal;
}

const generateId = () =>
  `mock_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

const money = (amount: number, currency: string) =>
  `${Number(amount).toFixed(2)} ${currency}`;

function copyFor(language: 'es' | 'en') {
  const es = language !== 'en';
  return {
    understanding: es ? 'Entendiendo la solicitud' : 'Understanding the request',
    intent: es ? 'Leyendo intención y alcance' : 'Reading intent and scope',
    readingContext: es
      ? 'Leyendo contexto de la cuenta'
      : 'Reading account context',
    contextReady: es ? 'Contexto listo' : 'Context ready',
    checkingSubscriptions: es
      ? 'Consultando suscripciones'
      : 'Checking subscriptions',
    subscriptionsReady: es
      ? 'Suscripciones revisadas'
      : 'Subscriptions checked',
    checkingUpcoming: es
      ? 'Revisando próximos cobros'
      : 'Checking upcoming charges',
    upcomingReady: es ? 'Cobros revisados' : 'Charges checked',
    noUpcoming: es ? 'Sin cobros próximos' : 'No upcoming charges',
    searchingNotes: es ? 'Buscando en notas' : 'Searching notes',
    notesReady: es ? 'Notas indexadas' : 'Notes indexed',
    listingTags: es ? 'Leyendo etiquetas' : 'Reading tags',
    tagsReady: es ? 'Etiquetas revisadas' : 'Tags checked',
    preparingAction: es ? 'Preparando la acción' : 'Preparing the action',
    actionReady: es ? 'Acción lista para confirmar' : 'Action ready to confirm',
    drafting: es ? 'Redactando respuesta' : 'Drafting the answer',
    draftingDetail: es ? 'Respuesta lista' : 'Response ready',
    account: es ? 'Cuenta' : 'Account',
    balance: es ? 'Saldo' : 'Balance',
    accounts: es ? 'Cuentas' : 'Accounts',
    subscriptions: es ? 'Suscripciones' : 'Subscriptions',
    notes: es ? 'Notas' : 'Notes',
    tags: es ? 'Etiquetas' : 'Tags',
    noAccount: es ? 'Sin cuenta activa' : 'No active account',
    active: es ? 'activas' : 'active',
    charges: es ? 'cobros' : 'charges',
    indexed: es ? 'indexadas' : 'indexed',
    loaded: es ? 'cargadas' : 'loaded',
    requiresConfirmation: es
      ? 'Requiere tu confirmación'
      : 'Requires your confirmation',
    nothingPending: es ? 'No hay nada pendiente' : 'Nothing pending',
  };
}

function scenarioCatalog(context: MockAgentContext): MockScenario[] {
  const es = context.language !== 'en';
  return [
    {
      id: 'general',
      label: es ? 'General' : 'General',
      description: es ? 'Resumen del contexto' : 'Context summary',
      prompt: es
        ? 'Resume lo que puedes hacer con mi cuenta.'
        : 'Summarize what you can do with my account.',
    },
    {
      id: 'finance',
      label: es ? 'Finanzas' : 'Finances',
      description: es ? 'Saldo y plan' : 'Balance and plan',
      prompt: es
        ? 'Revisa mi situación financiera y dime el siguiente paso.'
        : 'Review my financial situation and tell me the next step.',
    },
    {
      id: 'subscriptions',
      label: es ? 'Suscripciones' : 'Subscriptions',
      description: es ? 'Cobros y pausas' : 'Charges and pauses',
      prompt: es
        ? 'Revisa mis suscripciones y cuáles cobran pronto.'
        : 'Review my subscriptions and which ones charge soon.',
    },
    {
      id: 'notes',
      label: es ? 'Notas' : 'Notes',
      description: es ? 'Estructura y títulos' : 'Structure and titles',
      prompt: es
        ? 'Organiza mis notas y propón una estructura.'
        : 'Organize my notes and propose a structure.',
    },
    {
      id: 'tags',
      label: es ? 'Etiquetas' : 'Tags',
      description: es ? 'Taxonomía y ruido' : 'Taxonomy and noise',
      prompt: es
        ? 'Revisa mis etiquetas y simplifícalas.'
        : 'Review my tags and simplify them.',
    },
    {
      id: 'action',
      label: es ? 'Acción' : 'Action',
      description: es ? 'Confirmar o descartar' : 'Confirm or dismiss',
      prompt: es
        ? 'Pausa las suscripciones que no estoy usando.'
        : 'Pause the subscriptions I am not using.',
    },
    {
      id: 'error',
      label: es ? 'Error de tool' : 'Tool error',
      description: es ? 'Fallback sin inventar' : 'Fallback without inventing',
      prompt: es
        ? 'Intenta revisar mis cobros aunque el servicio falle.'
        : 'Try to check my charges even if the service fails.',
    },
    {
      id: 'deep',
      label: es ? 'Revisión profunda' : 'Deep review',
      description: es ? 'Varias tools' : 'Multiple tools',
      prompt: es
        ? 'Haz una revisión completa de mi cuenta, cobros, notas y etiquetas.'
        : 'Run a complete review of my account, charges, notes and tags.',
    },
  ];
}

function resolveScenario(prompt: string): MockScenarioId {
  const lower = prompt.toLowerCase();

  if (/(falla|error|timeout|no funciona)/.test(lower)) return 'error';
  if (/(pausa|cancel|aplica|confirm|desactiva)/.test(lower)) return 'action';
  if (/(suscrip|subscri|cobro|recurr)/.test(lower)) return 'subscriptions';
  if (/(financ|saldo|gasto|balance|dinero|ahorro)/.test(lower)) return 'finance';
  if (/(nota|note)/.test(lower)) return 'notes';
  if (/(tag|etiqueta)/.test(lower)) return 'tags';
  if (/(profund|completa|todo|general)/.test(lower)) return 'deep';
  return 'general';
}

function activeRows(context: MockAgentContext): AgentStepResultRow[] {
  return context.subscriptions.slice(0, 4).map((item) => ({
    label: item.name,
    value: `${money(item.amount, item.currency)}${
      item.next_charge_date ? ` · ${item.next_charge_date}` : ''
    }`,
  }));
}

function upcomingRows(context: MockAgentContext): AgentStepResultRow[] {
  return context.upcoming.slice(0, 3).map((item) => ({
    label: item.name,
    value: `${money(item.amount, item.currency)} · ${item.next_charge_date}`,
  }));
}

function accountRows(context: MockAgentContext): AgentStepResultRow[] {
  const t = copyFor(context.language);
  return [
    { label: t.account, value: context.accountName ?? t.noAccount },
    { label: t.balance, value: context.balance ?? '—' },
    { label: t.accounts, value: String(context.accounts) },
    { label: t.subscriptions, value: String(context.activeSubscriptions) },
  ];
}

function proposalFor(
  context: MockAgentContext,
  scenario: 'subscriptions' | 'action'
): AgentProposal | undefined {
  if (context.activeSubscriptions === 0) return undefined;

  const es = context.language !== 'en';
  const count = Math.min(2, context.activeSubscriptions);
  const noun = es
    ? count === 1
      ? 'suscripción'
      : 'suscripciones'
    : count === 1
      ? 'subscription'
      : 'subscriptions';

  return {
    id: `${scenario}_proposal`,
    title: es
      ? `Pausar ${count} ${noun}`
      : `Pause ${count} ${noun}`,
    detail: es
      ? 'Se mantienen en tu historial y puedes reactivarlas cuando quieras. No se aplicó nada todavía.'
      : 'They stay in your history and can be resumed anytime. Nothing has been applied yet.',
    confirmLabel: es ? 'Pausar' : 'Pause',
    cancelLabel: es ? 'Revisar antes' : 'Review first',
    appliedLabel: es ? 'Pausadas' : 'Paused',
    dismissedLabel: es ? 'Se mantienen activas' : 'Kept active',
  };
}

function generalScenario(context: MockAgentContext): MockScenarioDefinition {
  const t = copyFor(context.language);
  const es = context.language !== 'en';

  return {
    steps: [
      {
        kind: 'thinking',
        label: t.understanding,
        detail: t.intent,
        durationMs: 640,
      },
      {
        kind: 'context',
        label: t.readingContext,
        detail: t.contextReady,
        durationMs: 980,
        result: { rows: accountRows(context) },
      },
      {
        kind: 'thinking',
        label: t.drafting,
        detail: t.draftingDetail,
        durationMs: 760,
      },
    ],
    answer: es
      ? `Tengo contexto de **${context.accounts} cuentas**, **${context.activeSubscriptions} suscripciones activas**, **${context.notes} notas** y **${context.tags} etiquetas**.\n\nPuedo revisar tus finanzas, verificar próximos cobros, ordenar notas, simplificar etiquetas o preparar una acción y pedirte confirmación antes de aplicarla.\n\n¿Por dónde empiezo?`
      : `I have context from **${context.accounts} accounts**, **${context.activeSubscriptions} active subscriptions**, **${context.notes} notes** and **${context.tags} tags**.\n\nI can review your finances, check upcoming charges, organize notes, simplify tags or prepare an action and ask for your confirmation before applying it.\n\nWhere should I start?`,
  };
}

function financeScenario(context: MockAgentContext): MockScenarioDefinition {
  const t = copyFor(context.language);
  const es = context.language !== 'en';
  const rows = upcomingRows(context);

  return {
    steps: [
      {
        kind: 'thinking',
        label: t.understanding,
        detail: t.intent,
        durationMs: 720,
      },
      {
        kind: 'context',
        label: t.readingContext,
        detail: t.contextReady,
        durationMs: 1120,
        result: { rows: accountRows(context) },
      },
      {
        kind: 'tool',
        label: t.checkingUpcoming,
        detail: rows.length ? t.upcomingReady : t.noUpcoming,
        durationMs: 1340,
        result: {
          rows,
          note: rows.length
            ? undefined
            : es
              ? 'No hay cobros en la ventana próxima.'
              : 'No charges in the upcoming window.',
        },
      },
      {
        kind: 'thinking',
        label: t.drafting,
        detail: t.draftingDetail,
        durationMs: 840,
      },
    ],
    answer: es
      ? `Estoy viendo **${context.accountName ?? 'tu cuenta principal'}** con un saldo de **${context.balance ?? '—'}**.\n\n- **Suscripciones activas:** ${context.activeSubscriptions}\n- **Cobros próximos:** ${context.upcoming.length}\n\nPlan sugerido:\n1. Reserva los cobros de los próximos 7 días.\n2. Mantén el gasto fijo por debajo del saldo disponible.\n3. Revisa una suscripción que ya no uses.\n\nSi quieres, preparo la pausa de esa suscripción y te la dejo para confirmar.`
      : `I am looking at **${context.accountName ?? 'your main account'}** with a balance of **${context.balance ?? '—'}**.\n\n- **Active subscriptions:** ${context.activeSubscriptions}\n- **Upcoming charges:** ${context.upcoming.length}\n\nSuggested plan:\n1. Reserve the charges for the next 7 days.\n2. Keep fixed expenses below your available balance.\n3. Review one subscription you no longer use.\n\nIf you want, I can prepare that pause and leave it for you to confirm.`,
  };
}

function subscriptionsScenario(
  context: MockAgentContext
): MockScenarioDefinition {
  const t = copyFor(context.language);
  const es = context.language !== 'en';
  const subs = activeRows(context);
  const upcoming = upcomingRows(context);
  const next = context.upcoming[0];

  return {
    steps: [
      {
        kind: 'thinking',
        label: t.understanding,
        detail: t.intent,
        durationMs: 680,
      },
      {
        kind: 'tool',
        label: t.checkingSubscriptions,
        detail: subs.length
          ? `${subs.length} ${t.active}`
          : es
            ? 'Sin suscripciones activas'
            : 'No active subscriptions',
        durationMs: 1180,
        result: {
          rows: subs,
          note: subs.length ? undefined : t.nothingPending,
        },
      },
      {
        kind: 'tool',
        label: t.checkingUpcoming,
        detail: next
          ? `${next.name} · ${next.next_charge_date}`
          : t.noUpcoming,
        durationMs: 1460,
        result: {
          rows: upcoming,
          note: upcoming.length ? undefined : t.noUpcoming,
        },
      },
      {
        kind: 'thinking',
        label: t.drafting,
        detail: t.draftingDetail,
        durationMs: 880,
      },
    ],
    answer: es
      ? `Tienes **${context.activeSubscriptions} suscripciones activas** y **${context.upcoming.length} cobros próximos** en la ventana actual.${next ? `\n\nLa siguiente es **${next.name}** el **${next.next_charge_date}** por **${money(next.amount, next.currency)}**.` : ''}\n\nQué haría:\n- Revisar las que ya no uses.\n- Mantener al menos un aviso antes del cobro.\n- Comparar el costo recurrente contra tu saldo.\n\nDejé una propuesta abajo para pausar las que no se están usando.`
      : `You have **${context.activeSubscriptions} active subscriptions** and **${context.upcoming.length} upcoming charges** in the current window.${next ? `\n\nThe next one is **${next.name}** on **${next.next_charge_date}** for **${money(next.amount, next.currency)}**.` : ''}\n\nWhat I would do:\n- Review the ones you no longer use.\n- Keep at least one reminder before the charge.\n- Compare the recurring cost against your balance.\n\nI left a proposal below to pause the ones you are not using.`,
    proposal: proposalFor(context, 'subscriptions'),
  };
}

function notesScenario(context: MockAgentContext): MockScenarioDefinition {
  const t = copyFor(context.language);
  const es = context.language !== 'en';
  const titles = context.noteTitles.slice(0, 5);

  return {
    steps: [
      {
        kind: 'thinking',
        label: t.understanding,
        detail: t.intent,
        durationMs: 620,
      },
      {
        kind: 'tool',
        label: t.searchingNotes,
        detail: `${context.notes} ${t.indexed}`,
        durationMs: 1060,
        result: {
          chips: titles,
          note: titles.length
            ? undefined
            : es
              ? 'No hay títulos recientes para mostrar.'
              : 'No recent titles to show.',
        },
      },
      {
        kind: 'thinking',
        label: t.drafting,
        detail: t.draftingDetail,
        durationMs: 780,
      },
    ],
    answer: es
      ? `Veo **${context.notes} notas cargadas**${titles.length ? `. Las más recientes son ${titles.map((title) => `**${title}**`).join(', ')}` : ''}.\n\nUna estructura simple:\n1. **Bandeja de entrada** para lo nuevo.\n2. **Proyectos** para lo que tiene siguiente paso.\n3. **Referencia** para lo que solo necesitas consultar.\n4. **Archivo** para lo que no abriste en un mes.\n\nEmpieza moviendo las 5 más recientes a proyectos y archiva el resto si ya no tiene acción.`
      : `I can see **${context.notes} loaded notes**${titles.length ? `. The most recent are ${titles.map((title) => `**${title}**`).join(', ')}` : ''}.\n\nA simple structure:\n1. **Inbox** for what is new.\n2. **Projects** for what has a next step.\n3. **Reference** for what you only need to look up.\n4. **Archive** for what you have not opened in a month.\n\nStart by moving the 5 most recent into projects and archive the rest if they no longer have an action.`,
  };
}

function tagsScenario(context: MockAgentContext): MockScenarioDefinition {
  const t = copyFor(context.language);
  const es = context.language !== 'en';
  const names = context.tagNames.slice(0, 8);

  return {
    steps: [
      {
        kind: 'thinking',
        label: t.understanding,
        detail: t.intent,
        durationMs: 600,
      },
      {
        kind: 'tool',
        label: t.listingTags,
        detail: `${context.tags} ${t.loaded}`,
        durationMs: 940,
        result: {
          chips: names,
          note: names.length
            ? undefined
            : es
              ? 'No hay etiquetas cargadas.'
              : 'No tags loaded.',
        },
      },
      {
        kind: 'thinking',
        label: t.drafting,
        detail: t.draftingDetail,
        durationMs: 720,
      },
    ],
    answer: es
      ? `Tienes **${context.tags} etiquetas**${names.length ? `, entre ellas ${names.map((name) => `**${name}**`).join(', ')}` : ''}.\n\nPara reducir ruido:\n- Una etiqueta para **área** (Finanzas, Personal, Trabajo).\n- Una para **estado** (Pendiente, Pagado, Revisar).\n- Una para **proyecto** cuando de verdad lo necesites.\n\nSi dos etiquetas significan lo mismo, únelas y deja el nombre más claro.`
      : `You have **${context.tags} tags**${names.length ? `, including ${names.map((name) => `**${name}**`).join(', ')}` : ''}.\n\nTo reduce noise:\n- One tag for **area** (Finances, Personal, Work).\n- One for **status** (Pending, Paid, Review).\n- One for **project** only when you really need it.\n\nIf two tags mean the same thing, merge them and keep the clearest name.`,
  };
}

function actionScenario(context: MockAgentContext): MockScenarioDefinition {
  const t = copyFor(context.language);
  const es = context.language !== 'en';
  const subs = activeRows(context);
  const proposal = proposalFor(context, 'action');

  return {
    steps: [
      {
        kind: 'thinking',
        label: t.understanding,
        detail: t.intent,
        durationMs: 700,
      },
      {
        kind: 'context',
        label: t.readingContext,
        detail: t.contextReady,
        durationMs: 900,
        result: { rows: accountRows(context) },
      },
      {
        kind: 'tool',
        label: t.checkingSubscriptions,
        detail: `${context.activeSubscriptions} ${t.active}`,
        durationMs: 1260,
        result: { rows: subs },
      },
      {
        kind: 'action',
        label: t.preparingAction,
        detail: t.actionReady,
        durationMs: 860,
        result: { note: t.requiresConfirmation },
      },
      {
        kind: 'thinking',
        label: t.drafting,
        detail: t.draftingDetail,
        durationMs: 760,
      },
    ],
    answer: es
      ? `Preparé una propuesta para pausar las suscripciones que no se usan. **No la apliqué todavía**: necesito tu confirmación.\n\n- Se conserva el historial de cada suscripción.\n- Puedes reactivarlas cuando quieras.\n- Si prefieres revisarlas primero, descarta la propuesta.\n\nConfirma abajo para continuar.`
      : `I prepared a proposal to pause the subscriptions you are not using. **I have not applied it yet**: I need your confirmation.\n\n- Each subscription keeps its history.\n- You can resume them anytime.\n- If you prefer to review them first, dismiss the proposal.\n\nConfirm below to continue.`,
    proposal,
  };
}

function errorScenario(context: MockAgentContext): MockScenarioDefinition {
  const t = copyFor(context.language);
  const es = context.language !== 'en';

  return {
    steps: [
      {
        kind: 'thinking',
        label: t.understanding,
        detail: t.intent,
        durationMs: 660,
      },
      {
        kind: 'tool',
        label: t.checkingSubscriptions,
        detail: es
          ? 'El servicio no respondió (timeout 8s)'
          : 'The service did not respond (timeout 8s)',
        durationMs: 1180,
        status: 'error',
        result: {
          note: es
            ? 'Reintento automático agotado. Se usa el contexto en caché.'
            : 'Automatic retry exhausted. Falling back to cached context.',
        },
      },
      {
        kind: 'thinking',
        label: es ? 'Preparando fallback' : 'Preparing fallback',
        detail: es ? 'Respuesta con contexto parcial' : 'Answer with partial context',
        durationMs: 820,
      },
    ],
    answer: es
      ? `No pude consultar el servicio de suscripciones: la llamada agotó el tiempo de espera. **No voy a inventar los cobros.**\n\nLo que sí tengo del contexto cargado:\n- **${context.activeSubscriptions} suscripciones activas**\n- **${context.upcoming.length} cobros próximos**\n- Saldo actual: **${context.balance ?? '—'}**\n\nPuedes reintentar, o revisar Suscripciones manualmente mientras el servicio se recupera.`
      : `I could not query the subscriptions service: the call timed out. **I will not invent the charges.**\n\nWhat I do have from the loaded context:\n- **${context.activeSubscriptions} active subscriptions**\n- **${context.upcoming.length} upcoming charges**\n- Current balance: **${context.balance ?? '—'}**\n\nYou can retry, or review Subscriptions manually while the service recovers.`,
  };
}

function deepScenario(context: MockAgentContext): MockScenarioDefinition {
  const t = copyFor(context.language);
  const es = context.language !== 'en';
  const subs = activeRows(context);
  const upcoming = upcomingRows(context);
  const next = context.upcoming[0];
  const titles = context.noteTitles.slice(0, 4);

  return {
    steps: [
      {
        kind: 'thinking',
        label: t.understanding,
        detail: t.intent,
        durationMs: 740,
      },
      {
        kind: 'context',
        label: t.readingContext,
        detail: t.contextReady,
        durationMs: 980,
        result: { rows: accountRows(context) },
      },
      {
        kind: 'tool',
        label: t.checkingSubscriptions,
        detail: `${subs.length} ${t.active}`,
        durationMs: 1240,
        result: { rows: subs },
      },
      {
        kind: 'tool',
        label: t.checkingUpcoming,
        detail: next ? `${next.name} · ${next.next_charge_date}` : t.noUpcoming,
        durationMs: 1420,
        result: { rows: upcoming, note: upcoming.length ? undefined : t.noUpcoming },
      },
      {
        kind: 'tool',
        label: t.searchingNotes,
        detail: `${context.notes} ${t.indexed}`,
        durationMs: 880,
        result: { chips: titles },
      },
      {
        kind: 'thinking',
        label: t.drafting,
        detail: t.draftingDetail,
        durationMs: 960,
      },
    ],
    answer: es
      ? `## Lo que veo\n- **Cuenta:** ${context.accountName ?? 'sin cuenta activa'}\n- **Saldo:** ${context.balance ?? '—'}\n- **Suscripciones activas:** ${context.activeSubscriptions}\n- **Cobros próximos:** ${context.upcoming.length}\n- **Notas:** ${context.notes}\n- **Etiquetas:** ${context.tags}\n\n## Riesgos\n- Los cobros próximos compiten con el saldo disponible.\n- Las suscripciones sin uso siguen restando cada mes.\n- Si las etiquetas crecen sin regla, la búsqueda pierde precisión.\n\n## Plan\n1. Reserva los cobros de los próximos 7 días.\n2. Pausa una suscripción que ya no uses.\n3. Mueve las notas recientes a proyectos y archiva el resto.\n4. Deja una etiqueta por área y una por estado.\n\nPuedo preparar la pausa y pedirte confirmación antes de tocar nada.`
      : `## What I see\n- **Account:** ${context.accountName ?? 'no active account'}\n- **Balance:** ${context.balance ?? '—'}\n- **Active subscriptions:** ${context.activeSubscriptions}\n- **Upcoming charges:** ${context.upcoming.length}\n- **Notes:** ${context.notes}\n- **Tags:** ${context.tags}\n\n## Risks\n- Upcoming charges compete with your available balance.\n- Unused subscriptions keep costing every month.\n- If tags grow without a rule, search loses precision.\n\n## Plan\n1. Reserve the charges for the next 7 days.\n2. Pause one subscription you no longer use.\n3. Move recent notes into projects and archive the rest.\n4. Keep one tag per area and one per status.\n\nI can prepare the pause and ask for confirmation before touching anything.`,
    proposal: proposalFor(context, 'action'),
  };
}

function buildScenario(
  id: MockScenarioId,
  context: MockAgentContext
): MockScenarioDefinition {
  switch (id) {
    case 'finance':
      return financeScenario(context);
    case 'subscriptions':
      return subscriptionsScenario(context);
    case 'notes':
      return notesScenario(context);
    case 'tags':
      return tagsScenario(context);
    case 'action':
      return actionScenario(context);
    case 'error':
      return errorScenario(context);
    case 'deep':
      return deepScenario(context);
    case 'general':
    default:
      return generalScenario(context);
  }
}

export function useMockAgent(context: MockAgentContext) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const runningRef = useRef(0);
  const activeRef = useRef(false);

  const scenarios = useMemo(() => scenarioCatalog(context), [context]);

  const clearTimers = useCallback(() => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current.clear();
    runningRef.current += 1;
    activeRef.current = false;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const sendMessage = useCallback(
    async (
      text: string,
      forcedScenario?: MockScenarioId
    ): Promise<string | null> => {
      const prompt = text.trim();
      if (!prompt || activeRef.current) return null;
      activeRef.current = true;

      const scenarioId = forcedScenario ?? resolveScenario(prompt);
      const scenario = buildScenario(scenarioId, context);

      const userMessage: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: prompt,
        timestamp: new Date(),
        status: 'sent',
      };

      const assistantId = generateId();
      const steps: AgentStep[] = scenario.steps.map((step, index) => ({
        id: `${assistantId}_step_${index}`,
        kind: step.kind,
        label: step.label,
        detail: step.detail,
        status: index === 0 ? 'running' : 'pending',
        result: step.result,
      }));

      const assistantMessage: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        status: 'sent',
        steps,
        isRunning: true,
        proposal: scenario.proposal,
      };

      setMessages((current) => [...current, userMessage, assistantMessage]);
      setIsLoading(true);
      const runId = ++runningRef.current;
      let elapsed = 0;

      scenario.steps.forEach((definition, index) => {
        elapsed += definition.durationMs;
        const timer = setTimeout(() => {
          if (runningRef.current !== runId) return;

          setMessages((current) =>
            current.map((message) => {
              if (message.id !== assistantId) return message;
              const nextSteps = message.steps?.map((step, stepIndex) => {
                if (stepIndex === index) {
                  return {
                    ...step,
                    status: definition.status ?? ('done' as const),
                    durationMs: definition.durationMs,
                  };
                }
                if (stepIndex === index + 1) {
                  return { ...step, status: 'running' as const };
                }
                return step;
              });
              const last = index === scenario.steps.length - 1;
              return {
                ...message,
                steps: nextSteps,
                content: last ? scenario.answer : message.content,
                isRunning: !last,
              };
            })
          );

          if (index === scenario.steps.length - 1) {
            activeRef.current = false;
            setIsLoading(false);
          }
        }, elapsed);
        timers.current.add(timer);
      });

      return assistantId;
    },
    [context]
  );

  const sendScenario = useCallback(
    async (id: MockScenarioId): Promise<string | null> => {
      const scenario = scenarios.find((item) => item.id === id);
      if (!scenario) return null;
      return sendMessage(scenario.prompt, id);
    },
    [scenarios, sendMessage]
  );

  const retryMessage = useCallback(
    async (messageId: string) => {
      const message = messages.find((item) => item.id === messageId);
      if (!message || message.role !== 'user') return;
      clearTimers();
      setMessages((current) => current.filter((item) => item.id !== messageId));
      setIsLoading(false);
      await sendMessage(message.content);
    },
    [clearTimers, messages, sendMessage]
  );

  const clearMessages = useCallback(() => {
    clearTimers();
    setMessages([]);
    setIsLoading(false);
  }, [clearTimers]);

  return {
    messages,
    isLoading,
    error: null,
    rateLimitCountdown: null,
    isRateLimited: false,
    canSendMessage: !isLoading,
    sendMessage,
    sendScenario,
    scenarios,
    retryMessage,
    clearMessages,
  };
}
