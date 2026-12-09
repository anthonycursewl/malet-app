import type {
  ChatModelAdapter,
  ReasoningMessagePart,
  ThreadAssistantMessagePart,
  ThreadMessage,
  ThreadMessageLike,
  ToolCallMessagePart,
} from '@assistant-ui/react-native';

type DemoItem =
  | string
  | {
      name: string;
      amount?: number;
      currency?: string;
      next?: string;
    };

type ToolResult = {
  items?: DemoItem[];
  accounts?: number;
  subscriptions?: number;
  balance?: string;
  note?: string;
  requiresConfirmation?: boolean;
};

type Stage = {
  parts: ThreadAssistantMessagePart[];
  delay: number;
};

const DEMO = {
  account: 'Cuenta principal',
  balance: '1.240,00 USD',
  accounts: 3,
  subscriptions: [
    { name: 'Spotify', amount: 11.99, currency: 'USD', next: '12 dic' },
    { name: 'Notion', amount: 10, currency: 'USD', next: '15 dic' },
    { name: 'iCloud', amount: 2.99, currency: 'USD', next: '18 dic' },
    { name: 'Figma', amount: 15, currency: 'USD', next: '21 dic' },
  ],
  notes: ['Cierre de noviembre', 'Plan de ahorro 2027', 'Reembolsos pendientes'],
  tags: ['Finanzas', 'Personal', 'Trabajo', 'Suscripciones'],
};

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function reasoning(text: string, running = false): ReasoningMessagePart {
  return running
    ? { type: 'reasoning', text, status: { type: 'running' } }
    : { type: 'reasoning', text };
}

function toolCall(
  toolCallId: string,
  toolName: string,
  args: Record<string, string | number> = {},
  result?: ToolResult,
  isError = false
): ToolCallMessagePart {
  return {
    type: 'tool-call',
    toolCallId,
    toolName,
    args,
    argsText: JSON.stringify(args),
    ...(result !== undefined ? { result, isError } : {}),
  };
}

function text(value: string): ThreadAssistantMessagePart {
  return { type: 'text', text: value };
}

function createBuilder() {
  const parts: ThreadAssistantMessagePart[] = [];
  const stages: Stage[] = [];

  return {
    add(part: ThreadAssistantMessagePart, delay: number) {
      parts.push(part);
      stages.push({ parts: [...parts], delay });
    },
    replace(index: number, part: ThreadAssistantMessagePart, delay: number) {
      parts[index] = part;
      stages.push({ parts: [...parts], delay });
    },
    stages,
  };
}

function generalStages(): Stage[] {
  const b = createBuilder();
  b.add(reasoning('Entendiendo la solicitud…', true), 620);
  b.replace(0, reasoning('Entendiendo la solicitud'), 680);
  b.add(reasoning('Leyendo el contexto de la cuenta…', true), 720);
  b.replace(1, reasoning('Leyendo el contexto de la cuenta'), 820);
  b.add(
    toolCall('ctx-1', 'read_context', {}, {
      accounts: DEMO.accounts,
      subscriptions: DEMO.subscriptions.length,
      balance: DEMO.balance,
    }),
    880
  );
  b.add(
    text(
      'Tengo contexto de **3 cuentas**, **4 suscripciones activas**, **3 notas** y **4 etiquetas**.\n\nPuedo revisar tus finanzas, verificar próximos cobros, ordenar notas o preparar una acción y pedirte confirmación antes de aplicarla.'
    ),
    0
  );
  return b.stages;
}

function subscriptionsStages(): Stage[] {
  const b = createBuilder();
  b.add(reasoning('Entendiendo la solicitud…', true), 600);
  b.replace(0, reasoning('Entendiendo la solicitud'), 650);
  b.add(reasoning('Consultando suscripciones…', true), 680);
  b.replace(1, reasoning('Consultando suscripciones'), 760);
  b.add(
    toolCall('subs-1', 'list_subscriptions', {}, {
      items: DEMO.subscriptions,
    }),
    980
  );
  b.add(
    toolCall('upcoming-1', 'check_upcoming', {}, {
      items: DEMO.subscriptions.slice(0, 2),
    }),
    900
  );
  b.add(
    text(
      'Tienes **4 suscripciones activas** y **2 cobros próximos**.\n\nLa siguiente es **Spotify** el **12 dic** por **11.99 USD**.\n\nQué haría:\n- Revisar las que ya no uses.\n- Mantener un aviso antes del cobro.\n- Comparar el costo recurrente contra tu saldo.'
    ),
    0
  );
  return b.stages;
}

function notesStages(): Stage[] {
  const b = createBuilder();
  b.add(reasoning('Entendiendo la solicitud…', true), 580);
  b.replace(0, reasoning('Entendiendo la solicitud'), 620);
  b.add(reasoning('Buscando en notas…', true), 680);
  b.replace(1, reasoning('Buscando en notas'), 740);
  b.add(toolCall('notes-1', 'search_notes', {}, { items: DEMO.notes }), 860);
  b.add(
    text(
      'Veo **3 notas cargadas**. Una estructura simple:\n\n1. **Bandeja de entrada** para lo nuevo.\n2. **Proyectos** para lo que tiene siguiente paso.\n3. **Archivo** para lo que no abriste en un mes.\n\nEmpieza moviendo las más recientes a proyectos.'
    ),
    0
  );
  return b.stages;
}

function tagsStages(): Stage[] {
  const b = createBuilder();
  b.add(reasoning('Entendiendo la solicitud…', true), 560);
  b.replace(0, reasoning('Entendiendo la solicitud'), 600);
  b.add(reasoning('Leyendo etiquetas…', true), 650);
  b.replace(1, reasoning('Leyendo etiquetas'), 700);
  b.add(toolCall('tags-1', 'list_tags', {}, { items: DEMO.tags }), 820);
  b.add(
    text(
      'Tienes **4 etiquetas**. Para reducir ruido:\n\n- Una etiqueta para **área**.\n- Una para **estado**.\n- Una para **proyecto** solo cuando haga falta.\n\nSi dos significan lo mismo, únelas y deja el nombre más claro.'
    ),
    0
  );
  return b.stages;
}

function actionStages(): Stage[] {
  const b = createBuilder();
  b.add(reasoning('Entendiendo la solicitud…', true), 600);
  b.replace(0, reasoning('Entendiendo la solicitud'), 650);
  b.add(reasoning('Preparando la acción…', true), 700);
  b.replace(1, reasoning('Preparando la acción'), 780);
  b.add(
    toolCall('subs-2', 'list_subscriptions', {}, {
      items: DEMO.subscriptions.slice(0, 2),
    }),
    900
  );
  b.add(
    {
      type: 'data',
      name: 'confirmation',
      data: {
        title: 'Pausar 2 suscripciones',
        detail:
          'Se mantienen en tu historial y puedes reactivarlas cuando quieras. No se aplicó nada todavía.',
        confirmLabel: 'Pausar',
        cancelLabel: 'Revisar antes',
      },
    },
    780
  );
  b.add(
    text(
      'Preparé una propuesta para pausar las suscripciones que no se usan. **No la apliqué todavía**: necesito tu confirmación.'
    ),
    0
  );
  return b.stages;
}

function errorStages(): Stage[] {
  const b = createBuilder();
  b.add(reasoning('Entendiendo la solicitud…', true), 580);
  b.replace(0, reasoning('Entendiendo la solicitud'), 640);
  b.add(toolCall('subs-3', 'check_subscriptions'), 760);
  b.replace(
    1,
    toolCall(
      'subs-3',
      'check_subscriptions',
      {},
      { note: 'El servicio no respondió (timeout 8s)' },
      true
    ),
    880
  );
  b.add(reasoning('Preparando fallback…', true), 620);
  b.replace(2, reasoning('Preparando fallback'), 700);
  b.add(
    text(
      'No pude consultar el servicio de suscripciones: la llamada agotó el tiempo de espera. **No voy a inventar los cobros.**\n\nLo que sí tengo del contexto cargado:\n- **4 suscripciones activas**\n- **2 cobros próximos**\n- Saldo actual: **1.240,00 USD**\n\nPuedes reintentar o revisar Suscripciones manualmente.'
    ),
    0
  );
  return b.stages;
}

function buildStages(prompt: string): Stage[] {
  const lower = prompt.toLowerCase();
  if (/(falla|error|timeout|no funciona)/.test(lower)) return errorStages();
  if (/(pausa|cancel|aplica|confirm|desactiva)/.test(lower)) {
    return actionStages();
  }
  if (/(nota|note)/.test(lower)) return notesStages();
  if (/(tag|etiqueta)/.test(lower)) return tagsStages();
  if (/(suscrip|subscri|cobro|recurr)/.test(lower)) {
    return subscriptionsStages();
  }
  return generalStages();
}

function lastUserText(messages: readonly ThreadMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role !== 'user') continue;
    const part = message.content.find((item) => item.type === 'text');
    if (part && part.type === 'text') return part.text;
  }
  return '';
}

export const spikeAdapter: ChatModelAdapter = {
  async *run({ messages }) {
    const stages = buildStages(lastUserText(messages));
    for (const stage of stages) {
      yield { content: stage.parts };
      if (stage.delay > 0) {
        await wait(stage.delay);
      }
    }
  },
};

export const spikeInitialMessages: ThreadMessageLike[] = [
  {
    role: 'user',
    content: 'Revisa mis suscripciones y cuáles cobran pronto.',
  },
  {
    role: 'assistant',
    content: [
      reasoning('Entendiendo la solicitud'),
      reasoning('Consultando suscripciones'),
      toolCall('init-subs', 'list_subscriptions', {}, {
        items: DEMO.subscriptions,
      }),
      toolCall('init-upcoming', 'check_upcoming', {}, {
        items: DEMO.subscriptions.slice(0, 2),
      }),
      text(
        'Tienes **4 suscripciones activas** y **2 cobros próximos**.\n\nLa siguiente es **Spotify** el **12 dic** por **11.99 USD**.'
      ),
    ],
  },
];
