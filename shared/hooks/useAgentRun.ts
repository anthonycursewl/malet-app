import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  aiCopy,
  normalizeServerSteps,
  toStepResult,
  toolLabel,
  type AiLocale,
} from '@/shared/services/ai/ai-steps';
import {
  cancelRun,
  resumeRunStream,
  streamRun,
  type AiRunEvent,
  type AiRunStartPayload,
} from '@/shared/services/ai/ai-runs.service';
import type {
  AgentApproval,
  AgentStep,
  ChatMessage,
} from '@/shared/services/ai/ai.types';

const generateId = () =>
  `run_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

interface HistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

function settleThinkingSteps(steps: AgentStep[] = []): AgentStep[] {
  return steps.map((step) =>
    step.kind === 'thinking' && step.status === 'running'
      ? { ...step, status: 'done' }
      : step
  );
}

function settleEndedSteps(steps: AgentStep[] = []): AgentStep[] {
  return steps.map((step) => {
    if (step.status !== 'running') return step;
    if (step.kind === 'thinking') {
      return { ...step, status: 'done' };
    }
    return { ...step, status: 'error' };
  });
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
  locale?: AiLocale;
  maxTokens?: number;
  temperature?: number;
}

export interface RestoreChatContext {
  runId?: string | null;
  assistantId?: string | null;
  approvals?: AgentApproval[];
  locale?: AiLocale;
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
  const localeRef = useRef<AiLocale>('es');

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    []
  );

  const handleEvent = useCallback(
    (assistantId: string, event: AiRunEvent) => {
      const locale = localeRef.current;
      const copy = aiCopy(locale);

      if (event.runId) {
        runIdRef.current = event.runId;
        setRunId(event.runId);
        updateAssistant(setMessages, assistantId, (message) =>
          message.runId === event.runId
            ? message
            : { ...message, runId: event.runId }
        );
      }

      switch (event.type) {
        case 'text.delta':
          if (event.delta) {
            updateAssistant(setMessages, assistantId, (message) => ({
              ...message,
              content: `${message.content}${event.delta}`,
              steps: message.steps
                ? settleThinkingSteps(message.steps)
                : message.steps,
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
                  label: copy.reasoning,
                  detail: event.delta,
                  status: 'running',
                });
              }
              return { ...message, steps };
            });
          }
          break;

        case 'tool.started': {
          const stepId = event.toolCallId ?? generateId();
          updateAssistant(setMessages, assistantId, (message) => {
            let steps = settleThinkingSteps(message.steps ?? []);
            const step: AgentStep = {
              id: stepId,
              kind: 'tool',
              label: toolLabel(event.name ?? 'Tool', locale),
              detail: copy.running,
              status: 'running',
            };
            if (event.input !== undefined) step.input = event.input;
            const index = steps.findIndex((item) => item.id === stepId);
            if (index >= 0) {
              steps = steps.map((item, itemIndex) =>
                itemIndex === index ? { ...item, ...step } : item
              );
            } else {
              steps = [...steps, step];
            }
            return { ...message, steps };
          });
          break;
        }

        case 'tool.completed': {
          const failed = event.status === 'error';
          const stepId = event.toolCallId ?? generateId();
          updateAssistant(setMessages, assistantId, (message) => {
            const steps = [...(message.steps ?? [])];
            const step: AgentStep = {
              id: stepId,
              kind: 'tool',
              label: toolLabel(event.name ?? 'Tool', locale),
              detail: failed
                ? event.error ?? copy.toolFailed
                : copy.done,
              status: failed ? 'error' : 'done',
              durationMs: event.durationMs,
              result: failed ? undefined : toStepResult(event.output),
            };
            if (event.input !== undefined) step.input = event.input;
            if (event.output !== undefined) step.output = event.output;
            const index = steps.findIndex((item) => item.id === stepId);
            if (index >= 0) {
              steps[index] = { ...steps[index], ...step };
            } else {
              steps.push(step);
            }
            return { ...message, steps };
          });
          break;
        }

        case 'tool.approval_required':
          if (event.approvalId) {
            const approval: AgentApproval = {
              id: event.approvalId,
              toolCallId: event.toolCallId ?? '',
              toolName: event.name ?? 'Tool',
              arguments: event.arguments ?? {},
              status: 'pending',
            };
            const stepId =
              approval.toolCallId ||
              `${assistantId}_approval_${approval.id}`;

            setApprovals((current) => [
              ...current.filter((item) => item.id !== approval.id),
              approval,
            ]);
            updateAssistant(setMessages, assistantId, (message) => {
              let steps = settleThinkingSteps(message.steps ?? []);
              const step: AgentStep = {
                id: stepId,
                kind: 'action',
                label: toolLabel(approval.toolName, locale),
                detail: copy.approvalRequired,
                status: 'pending',
                input: approval.arguments,
              };
              const index = steps.findIndex((item) => item.id === stepId);
              if (index >= 0) {
                steps = steps.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, ...step } : item
                );
              } else {
                steps = [...steps, step];
              }
              return {
                ...message,
                steps,
                approvals: [
                  ...(message.approvals ?? []).filter(
                    (item) => item.id !== approval.id
                  ),
                  approval,
                ],
              };
            });
          }
          break;

        case 'run.completed':
          updateAssistant(setMessages, assistantId, (message) => {
            let steps = settleThinkingSteps(message.steps ?? []);
            const hasToolOrAction = steps.some(
              (step) => step.kind === 'tool' || step.kind === 'action'
            );
            if (!hasToolOrAction) {
              const normalized = normalizeServerSteps(
                event.steps,
                event.runId ?? assistantId,
                locale
              );
              if (normalized.length > 0) {
                steps = [...steps, ...normalized];
              }
            }
            return {
              ...message,
              content: message.content || event.content || '',
              steps,
              isRunning: false,
            };
          });
          setIsLoading(false);
          break;

        case 'run.error':
          setError(event.message ?? copy.failed);
          setMessages((current) => {
            const index = current.findIndex(
              (message) => message.id === assistantId
            );
            if (index < 0) return current;
            return current.map((message, messageIndex) => {
              if (messageIndex === index) {
                return {
                  ...message,
                  content:
                    message.content || event.message || copy.failed,
                  steps: settleEndedSteps(message.steps),
                  isRunning: false,
                };
              }
              if (messageIndex === index - 1 && message.role === 'user') {
                return { ...message, status: 'error' };
              }
              return message;
            });
          });
          setIsLoading(false);
          break;

        case 'run.cancelled':
          updateAssistant(setMessages, assistantId, (message) => ({
            ...message,
            steps: settleEndedSteps(message.steps),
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

  const streamPrompt = useCallback(
    async (
      prompt: string,
      history: HistoryMessage[],
      options: AgentRunOptions
    ): Promise<string | null> => {
      optionsRef.current = options;
      if (options.locale) localeRef.current = options.locale;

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
              : localeRef.current === 'en'
                ? 'Could not reach the agent.'
                : 'No se pudo conectar con el agente.';
          setError(message);
          setMessages((current) => {
            const index = current.findIndex(
              (item) => item.id === assistantId
            );
            if (index < 0) return current;
            return current.map((item, itemIndex) => {
              if (itemIndex === index) {
                return {
                  ...item,
                  content: item.content || message,
                  steps: settleEndedSteps(item.steps),
                  isRunning: false,
                };
              }
              if (itemIndex === index - 1 && item.role === 'user') {
                return { ...item, status: 'error' };
              }
              return item;
            });
          });
          setIsLoading(false);
        }
      } finally {
        if (abortRef.current === abort) {
          abortRef.current = null;
        }
        setIsLoading(false);
        updateAssistant(setMessages, assistantId, (message) => ({
          ...message,
          isRunning: false,
          steps: settleEndedSteps(message.steps),
        }));
      }

      return assistantId;
    },
    [handleEvent]
  );

  const sendMessage = useCallback(
    async (
      text: string,
      options: AgentRunOptions = {}
    ): Promise<string | null> => {
      const prompt = text.trim();
      if (!prompt || isLoading) return null;

      const history: HistoryMessage[] = messages
        .filter(
          (message) =>
            message.role !== 'system' &&
            !message.isRunning &&
            Boolean(message.content)
        )
        .map((message) => ({
          role:
            message.role === 'user'
              ? ('user' as const)
              : ('assistant' as const),
          content: message.content,
        }))
        .slice(-20);

      return streamPrompt(prompt, history, options);
    },
    [isLoading, messages, streamPrompt]
  );

  const retryMessage = useCallback(
    async (messageId: string): Promise<string | null> => {
      if (isLoading || approvals.length > 0) return null;

      const index = messages.findIndex(
        (message) => message.id === messageId && message.role === 'user'
      );
      if (index < 0) return null;

      const target = messages[index];
      const prompt = target.content.trim();
      if (!prompt) return null;

      const history: HistoryMessage[] = messages
        .slice(0, index)
        .filter(
          (message) =>
            message.role !== 'system' &&
            !message.isRunning &&
            Boolean(message.content)
        )
        .map((message) => ({
          role:
            message.role === 'user'
              ? ('user' as const)
              : ('assistant' as const),
          content: message.content,
        }))
        .slice(-20);

      setMessages((current) => {
        const currentIndex = current.findIndex(
          (message) => message.id === messageId
        );
        return currentIndex >= 0 ? current.slice(0, currentIndex) : current;
      });
      setApprovals([]);
      setError(null);

      return streamPrompt(prompt, history, optionsRef.current);
    },
    [approvals.length, isLoading, messages, streamPrompt]
  );

  const decideApproval = useCallback(
    async (approvalId: string, decision: 'approve' | 'reject') => {
      const currentRunId = runIdRef.current;
      const assistantId = activeAssistantRef.current;
      if (!currentRunId || !assistantId || isLoading) return;

      const locale = localeRef.current;
      const copy = aiCopy(locale);
      const target = approvals.find((item) => item.id === approvalId);
      const stepId =
        target?.toolCallId || `${assistantId}_approval_${approvalId}`;

      setApprovals((current) =>
        current.filter((approval) => approval.id !== approvalId)
      );
      updateAssistant(setMessages, assistantId, (message) => ({
        ...message,
        steps: (message.steps ?? []).map((step) =>
          step.id === stepId
            ? {
                ...step,
                status: decision === 'approve' ? 'done' : 'error',
                detail:
                  decision === 'approve' ? copy.approved : copy.rejected,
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
              : localeRef.current === 'en'
                ? 'Could not continue the run.'
                : 'No se pudo continuar la corrida.'
          );
        }
      } finally {
        if (abortRef.current === abort) abortRef.current = null;
        setIsLoading(false);
        updateAssistant(setMessages, assistantId, (message) => ({
          ...message,
          isRunning: false,
          steps: settleEndedSteps(message.steps),
        }));
      }
    },
    [approvals, handleEvent, isLoading]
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
        message.isRunning
          ? {
              ...message,
              isRunning: false,
              steps: settleEndedSteps(message.steps),
            }
          : message
      )
    );
  }, []);

  const clearMessages = useCallback(() => {
    const hadActiveStream = abortRef.current !== null;
    abortRef.current?.abort();
    abortRef.current = null;
    const currentRunId = runIdRef.current;
    if (hadActiveStream && currentRunId) {
      void cancelRun(currentRunId).catch(() => {
        // best effort
      });
    }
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
      context: RestoreChatContext = {}
    ) => {
      abortRef.current?.abort();
      abortRef.current = null;
      if (context.locale) localeRef.current = context.locale;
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
    retryMessage,
    decideApproval,
    cancel,
    clearMessages,
    restoreChat,
  };
}
