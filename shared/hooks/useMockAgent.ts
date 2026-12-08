import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AgentStep,
  AgentStepKind,
  ChatMessage,
} from '@/shared/services/ai/ai.types';

export interface MockAgentContext {
  language: 'es' | 'en';
  userName?: string | null;
  accountName?: string | null;
  balance?: string | null;
  accounts: number;
  activeSubscriptions: number;
  upcoming: {
    name: string;
    amount: number;
    currency: string;
    next_charge_date: string;
  }[];
  notes: number;
  tags: number;
}

interface MockStepDefinition {
  kind: AgentStepKind;
  label: string;
  detail: string;
  durationMs: number;
}

const generateId = () =>
  `mock_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

function copyFor(language: 'es' | 'en') {
  return language === 'en'
    ? {
        understanding: 'Understanding the request',
        intent: 'Intent detected',
        readingContext: 'Reading account context',
        contextReady: 'Context ready',
        checkingSubscriptions: 'Checking subscriptions',
        checkingUpcoming: 'Checking upcoming charges',
        searchingNotes: 'Searching notes',
        listingTags: 'Reading tags',
        drafting: 'Drafting the answer',
        draftingDetail: 'Response ready',
        done: 'Done',
      }
    : {
        understanding: 'Entendiendo la solicitud',
        intent: 'Intención detectada',
        readingContext: 'Leyendo el contexto de la cuenta',
        contextReady: 'Contexto listo',
        checkingSubscriptions: 'Consultando suscripciones',
        checkingUpcoming: 'Revisando próximos cobros',
        searchingNotes: 'Buscando notas',
        listingTags: 'Leyendo etiquetas',
        drafting: 'Redactando respuesta',
        draftingDetail: 'Respuesta lista',
        done: 'Listo',
      };
}

function buildAnswer(prompt: string, context: MockAgentContext): string {
  const lower = prompt.toLowerCase();
  const isEnglish = context.language === 'en';
  const next = context.upcoming[0];

  if (/suscrip|subscri|charg|cobro|recurr/.test(lower)) {
    if (context.activeSubscriptions === 0) {
      return isEnglish
        ? 'You do not have active subscriptions right now. If you add one, I can track its next charge and warn you before it happens.'
        : 'Ahora mismo no tienes suscripciones activas. Si agregas una, puedo seguir su próximo cobro y avisarte antes de que ocurra.';
    }

    const upcomingLine = next
      ? isEnglish
        ? `The next one is **${next.name}** on **${next.next_charge_date}** for **${next.amount} ${next.currency}**.`
        : `La siguiente es **${next.name}** el **${next.next_charge_date}** por **${next.amount} ${next.currency}**.`
      : isEnglish
        ? 'There are no charges in the upcoming window.'
        : 'No hay cobros en la ventana próxima.';

    return isEnglish
      ? `You have **${context.activeSubscriptions} active subscriptions**. ${upcomingLine}\n\nNext steps:\n- Review the ones you no longer use.\n- Keep at least one reminder active before the charge.\n- Compare the total recurring cost against your balance.`
      : `Tienes **${context.activeSubscriptions} suscripciones activas**. ${upcomingLine}\n\nSiguientes pasos:\n- Revisa las que ya no uses.\n- Mantén al menos un aviso activo antes del cobro.\n- Compara el costo recurrente total contra tu saldo.`;
  }

  if (/financ|saldo|gasto|balance|dinero|ahorro/.test(lower)) {
    return isEnglish
      ? `I am looking at **${context.accountName ?? 'your main account'}** with a balance of **${context.balance ?? '—'}**.\n\nYou have **${context.activeSubscriptions} active subscriptions** and **${context.upcoming.length} upcoming charges** in the current window.\n\nSuggested plan:\n1. Reserve the upcoming charges first.\n2. Keep fixed expenses below your available balance.\n3. Review one recurring cost this week.`
      : `Estoy viendo **${context.accountName ?? 'tu cuenta principal'}** con un saldo de **${context.balance ?? '—'}**.\n\nTienes **${context.activeSubscriptions} suscripciones activas** y **${context.upcoming.length} cobros próximos** en la ventana actual.\n\nPlan sugerido:\n1. Reserva primero los próximos cobros.\n2. Mantén los gastos fijos por debajo de tu saldo disponible.\n3. Revisa un gasto recurrente esta semana.`;
  }

  if (/nota|note/.test(lower)) {
    return isEnglish
      ? `I can see **${context.notes} loaded notes**. A simple structure would be: inbox, projects, reference and archive.\n\nStart by moving the most recent notes into projects, then archive anything you have not opened in a month.`
      : `Veo **${context.notes} notas cargadas**. Una estructura simple sería: bandeja de entrada, proyectos, referencia y archivo.\n\nEmpieza moviendo las notas más recientes a proyectos y archiva lo que no hayas abierto en un mes.`;
  }

  if (/tag|etiqueta/.test(lower)) {
    return isEnglish
      ? `You have **${context.tags} tags**. Keep the taxonomy small: one tag for area, one for status and one for project.\n\nIf two tags mean the same thing, merge them and leave the clearest name.`
      : `Tienes **${context.tags} etiquetas**. Mantén la taxonomía pequeña: una etiqueta para área, una para estado y una para proyecto.\n\nSi dos etiquetas significan lo mismo, únelas y deja el nombre más claro.`;
  }

  return isEnglish
    ? `I have context from **${context.accounts} accounts**, **${context.activeSubscriptions} active subscriptions**, **${context.notes} notes** and **${context.tags} tags**.\n\nI can review your finances, check upcoming charges, organize notes or simplify your tags. What should I start with?`
    : `Tengo contexto de **${context.accounts} cuentas**, **${context.activeSubscriptions} suscripciones activas**, **${context.notes} notas** y **${context.tags} etiquetas**.\n\nPuedo revisar tus finanzas, verificar próximos cobros, ordenar notas o simplificar etiquetas. ¿Por dónde empiezo?`;
}

function buildSteps(prompt: string, context: MockAgentContext): MockStepDefinition[] {
  const lower = prompt.toLowerCase();
  const text = copyFor(context.language);
  const next = context.upcoming[0];
  const steps: MockStepDefinition[] = [
    {
      kind: 'thinking',
      label: text.understanding,
      detail: text.intent,
      durationMs: 620 + (prompt.length % 9) * 28,
    },
  ];

  if (/suscrip|subscri|charg|cobro|recurr/.test(lower)) {
    steps.push(
      {
        kind: 'tool',
        label: text.checkingSubscriptions,
        detail: `${context.activeSubscriptions} ${context.language === 'en' ? 'active' : 'activas'}`,
        durationMs: 1050,
      },
      {
        kind: 'tool',
        label: text.checkingUpcoming,
        detail: next
          ? `${next.name} · ${next.next_charge_date}`
          : context.language === 'en'
            ? 'No upcoming charges'
            : 'Sin cobros próximos',
        durationMs: 1380,
      }
    );
  } else if (/financ|saldo|gasto|balance|dinero|ahorro/.test(lower)) {
    steps.push(
      {
        kind: 'context',
        label: text.readingContext,
        detail: `${context.accounts} ${context.language === 'en' ? 'accounts' : 'cuentas'}`,
        durationMs: 920,
      },
      {
        kind: 'tool',
        label: text.checkingUpcoming,
        detail: `${context.upcoming.length} ${context.language === 'en' ? 'charges' : 'cobros'}`,
        durationMs: 1240,
      }
    );
  } else if (/nota|note/.test(lower)) {
    steps.push({
      kind: 'tool',
      label: text.searchingNotes,
      detail: `${context.notes} ${context.language === 'en' ? 'notes' : 'notas'}`,
      durationMs: 980,
    });
  } else if (/tag|etiqueta/.test(lower)) {
    steps.push({
      kind: 'tool',
      label: text.listingTags,
      detail: `${context.tags} ${context.language === 'en' ? 'tags' : 'etiquetas'}`,
      durationMs: 860,
    });
  } else {
    steps.push({
      kind: 'context',
      label: text.readingContext,
      detail: `${context.accounts} ${context.language === 'en' ? 'accounts' : 'cuentas'} · ${context.activeSubscriptions} ${context.language === 'en' ? 'subscriptions' : 'suscripciones'}`,
      durationMs: 780,
    });
  }

  steps.push({
    kind: 'thinking',
    label: text.drafting,
    detail: text.draftingDetail,
    durationMs: 720 + (prompt.length % 7) * 32,
  });

  return steps;
}

export function useMockAgent(context: MockAgentContext) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const runningRef = useRef(0);

  const clearTimers = useCallback(() => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current.clear();
    runningRef.current += 1;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const sendMessage = useCallback(
    async (text: string): Promise<string | null> => {
      const prompt = text.trim();
      if (!prompt || isLoading) return null;

      const userMessage: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: prompt,
        timestamp: new Date(),
        status: 'sent',
      };

      const assistantId = generateId();
      const definitions = buildSteps(prompt, context);
      const answer = buildAnswer(prompt, context);
      const steps: AgentStep[] = definitions.map((step, index) => ({
        id: `${assistantId}_step_${index}`,
        kind: step.kind,
        label: step.label,
        detail: step.detail,
        status: index === 0 ? 'running' : 'pending',
      }));

      const assistantMessage: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        status: 'sent',
        steps,
        isRunning: true,
      };

      setMessages((current) => [...current, userMessage, assistantMessage]);
      setIsLoading(true);
      const runId = ++runningRef.current;
      let elapsed = 0;

      definitions.forEach((definition, index) => {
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
                    status: 'done' as const,
                    durationMs: definition.durationMs,
                  };
                }
                if (stepIndex === index + 1) {
                  return { ...step, status: 'running' as const };
                }
                return step;
              });
              const last = index === definitions.length - 1;
              return {
                ...message,
                steps: nextSteps,
                content: last ? answer : message.content,
                isRunning: !last,
              };
            })
          );

          if (index === definitions.length - 1) {
            setIsLoading(false);
          }
        }, elapsed);
        timers.current.add(timer);
      });

      return assistantId;
    },
    [context, isLoading]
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
    retryMessage,
    clearMessages,
  };
}
