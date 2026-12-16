import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type {
  AgentApproval,
  AgentStepResult,
  ChatMessage,
} from '@/shared/services/ai/ai.types';
import {
  cancelRun,
  resumeRunStream,
  streamRun,
  type AiRunEvent,
  type AiRunStartPayload,
} from '@/shared/services/ai/ai-runs.service';

const generateId = () =>
  `run_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

const TOOL_LABELS: Record<string, string> = {
  get_accounts: 'Cuentas',
  get_subscriptions: 'Suscripciones',
  get_upcoming_charges: 'Próximos cobros',
  search_notes: 'Notas',
};

function toolLabel(name: string): string {
  return TOOL_LABELS[name] ?? name;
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

function toStepResult(output: unknown): AgentStepResult | undefined {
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

function updateAssistant(
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>,
  assistantId: string,
  updater: (message: ChatMessage) => ChatMessage
) {
  setMessages((current) =>
    current.map((message) =>
      message.id === assistantId ? updater(message) : message
    )
  );
}

export interface AgentRunOptions {
  providerConfigId?: string;
  model?: string;
  conversationId?: string;
  locale?: 'es' | 'en';
  maxTokens?: number;
  temperature?: number;
}

export function useAgentRun() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approvals, setApprovals] = useState<AgentApproval[]>([]);
  const [runId, setRunId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const activeAssistantRef = useRef<string | null>(null);
  const runIdRef = useRef<string | null>(null);
  const optionsRef = useRef<AgentRunOptions>({});

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    []
  );

  const handleEvent = useCallback(
    (assistantId: string, event: AiRunEvent) => {
      if (event.runId) {
        runIdRef.current = event.runId;
        setRunId(event.runId);
      }

      switch (event.type) {
        case 'text.delta':
          if (event.delta) {
            updateAssistant(setMessages, assistantId, (message) => ({
              ...message,
              content: `${message.content}${event.delta}`,
            }));
          }
          break;

        case 'reasoning.delta':
          if (event.delta) {
            updateAssistant(setMessages, assistantId, (message) => {
              const steps = [...(message.steps ?? [])];
              const index = steps.findIndex(
                (step) => step.id === `${assistantId}_reasoning`
              );
              if (index >= 0) {
                steps[index] = {
                  ...steps[index],
                  detail: `${steps[index].detail ?? ''}${event.delta}`,
                };
              } else {
                steps.push({
                  id: `${assistantId}_reasoning`,
                  kind: 'thinking',
                  label: 'Razonando',
                  detail: event.delta,
                  status: 'running',
                });
              }
              return { ...message, steps };
            });
          }
          break;

        case 'tool.started':
          if (event.toolCallId) {
            updateAssistant(setMessages, assistantId, (message) => ({
              ...message,
              steps: [
                ...(message.steps ?? []),
                {
                  id: event.toolCallId!,
                  kind: 'tool',
                  label: toolLabel(event.name ?? 'Tool'),
                  detail: 'Ejecutando…',
                  status: 'running',
                },
              ],
            }));
          }
          break;

        case 'tool.completed':
          if (event.toolCallId) {
            updateAssistant(setMessages, assistantId, (message) => ({
              ...message,
              steps: (message.steps ?? []).map((step) =>
                step.id === event.toolCallId
                  ? {
                      ...step,
                      status:
                        event.status === 'error' ? 'error' : 'done',
                      durationMs: event.durationMs,
                      detail:
                        event.status === 'error'
                          ? event.error ?? 'La tool falló'
                          : 'Listo',
                      result: toStepResult(event.output),
                    }
                  : step
              ),
            }));
          }
          break;

        case 'tool.approval_required':
          if (event.approvalId) {
            const approval: AgentApproval = {
              id: event.approvalId,
              toolCallId: event.toolCallId ?? '',
              toolName: event.name ?? 'Tool',
              arguments: event.arguments ?? {},
              status: 'pending',
            };
            setApprovals((current) => [
              ...current.filter((item) => item.id !== approval.id),
              approval,
            ]);
            updateAssistant(setMessages, assistantId, (message) => ({
              ...message,
              steps: [
                ...(message.steps ?? []),
                {
                  id: `${assistantId}_approval_${approval.id}`,
                  kind: 'action',
                  label: toolLabel(approval.toolName),
                  detail: 'Requiere tu confirmación',
                  status: 'pending',
                },
              ],
              approvals: [...(message.approvals ?? []), approval],
            }));
          }
          break;

        case 'run.completed':
          updateAssistant(setMessages, assistantId, (message) => ({
            ...message,
            content: event.content ?? message.content,
            steps: event.steps ?? message.steps,
            isRunning: false,
          }));
          setIsLoading(false);
          break;

        case 'run.error':
          setError(event.message ?? 'El agente no pudo completar la tarea');
          updateAssistant(setMessages, assistantId, (message) => ({
            ...message,
            content:
              message.content ||
              event.message ||
              'El agente no pudo completar la tarea.',
            isRunning: false,
          }));
          setIsLoading(false);
          break;

        case 'run.cancelled':
          updateAssistant(setMessages, assistantId, (message) => ({
            ...message,
            isRunning: false,
          }));
          setIsLoading(false);
          break;

        default:
          break;
      }
    },
    []
  );

  const sendMessage = useCallback(
    async (
      text: string,
      options: AgentRunOptions = {}
    ): Promise<string | null> => {
      const prompt = text.trim();
      if (!prompt || isLoading) return null;

      optionsRef.current = options;
      const userMessage: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: prompt,
        timestamp: new Date(),
        status: 'sent',
      };
      const assistantId = generateId();
      const assistantMessage: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        status: 'sent',
        steps: [],
        isRunning: true,
      };

      const history = messages
        .filter((message) => !message.isRunning && message.content)
        .map((message) => ({
          role: message.role === 'user' ? ('user' as const) : ('assistant' as const),
          content: message.content,
        }))
        .slice(-20);

      setMessages((current) => [
        ...current,
        userMessage,
        assistantMessage,
      ]);
      setApprovals([]);
      setError(null);
      setIsLoading(true);

      const abort = new AbortController();
      abortRef.current = abort;
      activeAssistantRef.current = assistantId;

      const payload: AiRunStartPayload = {
        messages: [...history, { role: 'user', content: prompt }],
        providerConfigId: options.providerConfigId,
        model: options.model,
        conversationId: options.conversationId,
        locale: options.locale,
        maxTokens: options.maxTokens ?? 4096,
        temperature: options.temperature ?? 0.5,
      };

      try {
        await streamRun(
          payload,
          (event) => handleEvent(assistantId, event),
          abort.signal
        );
      } catch (streamError) {
        if (!abort.signal.aborted) {
          const message =
            streamError instanceof Error
              ? streamError.message
              : 'No se pudo conectar con el agente.';
          setError(message);
          updateAssistant(setMessages, assistantId, (messageState) => ({
            ...messageState,
            content: messageState.content || message,
            isRunning: false,
          }));
        }
      } finally {
        if (abortRef.current === abort) {
          abortRef.current = null;
        }
        setIsLoading(false);
        updateAssistant(setMessages, assistantId, (message) => ({
          ...message,
          isRunning: false,
        }));
      }

      return assistantId;
    },
    [handleEvent, isLoading, messages]
  );

  const decideApproval = useCallback(
    async (approvalId: string, decision: 'approve' | 'reject') => {
      const currentRunId = runIdRef.current;
      const assistantId = activeAssistantRef.current;
      if (!currentRunId || !assistantId || isLoading) return;

      setApprovals((current) =>
        current.filter((approval) => approval.id !== approvalId)
      );
      updateAssistant(setMessages, assistantId, (message) => ({
        ...message,
        steps: (message.steps ?? []).map((step) =>
          step.id === `${assistantId}_approval_${approvalId}`
            ? {
                ...step,
                status: decision === 'approve' ? 'done' : 'error',
                detail:
                  decision === 'approve' ? 'Aprobado' : 'Rechazado',
              }
            : step
        ),
        approvals: (message.approvals ?? []).filter(
          (approval) => approval.id !== approvalId
        ),
      }));

      setIsLoading(true);
      setError(null);
      const abort = new AbortController();
      abortRef.current = abort;

      try {
        await resumeRunStream(
          currentRunId,
          approvalId,
          decision,
          (event) => handleEvent(assistantId, event),
          abort.signal
        );
      } catch (streamError) {
        if (!abort.signal.aborted) {
          setError(
            streamError instanceof Error
              ? streamError.message
              : 'No se pudo continuar la corrida.'
          );
        }
      } finally {
        if (abortRef.current === abort) abortRef.current = null;
        setIsLoading(false);
      }
    },
    [handleEvent, isLoading]
  );

  const cancel = useCallback(async () => {
    abortRef.current?.abort();
    abortRef.current = null;
    const currentRunId = runIdRef.current;
    if (currentRunId) {
      try {
        await cancelRun(currentRunId);
      } catch {
        // best effort
      }
    }
    setIsLoading(false);
    setMessages((current) =>
      current.map((message) =>
        message.isRunning ? { ...message, isRunning: false } : message
      )
    );
  }, []);

  const clearMessages = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    activeAssistantRef.current = null;
    runIdRef.current = null;
    setMessages([]);
    setApprovals([]);
    setRunId(null);
    setError(null);
    setIsLoading(false);
  }, []);

  const restoreChat = useCallback(
    (
      nextMessages: ChatMessage[],
      context: {
        runId?: string | null;
        assistantId?: string | null;
        approvals?: AgentApproval[];
      } = {}
    ) => {
      abortRef.current?.abort();
      abortRef.current = null;
      const nextRunId = context.runId ?? null;
      runIdRef.current = nextRunId;
      activeAssistantRef.current = context.assistantId ?? null;
      setRunId(nextRunId);
      setMessages(nextMessages);
      setApprovals(context.approvals ?? []);
      setError(null);
      setIsLoading(false);
    },
    []
  );

  return {
    messages,
    isLoading,
    error,
    approvals,
    runId,
    canSendMessage: !isLoading && approvals.length === 0,
    sendMessage,
    decideApproval,
    cancel,
    clearMessages,
    restoreChat,
  };
}
