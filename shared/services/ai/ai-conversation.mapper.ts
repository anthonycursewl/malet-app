import type {
  AgentApproval,
  ChatMessage,
} from './ai.types';
import type { AiConversationDetail } from './ai-conversations.service';
import type { AiRunMessage, AiRunState } from './ai-runs.service';
import {
  aiCopy,
  normalizeServerSteps,
  toolLabel,
  type AiLocale,
} from './ai-steps';

export interface RestoredConversationChat {
  messages: ChatMessage[];
  activeRunId: string | null;
  activeAssistantId: string | null;
  approvals: AgentApproval[];
}

function lastUserMessage(messages: AiRunMessage[]): AiRunMessage | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (
      message.role === 'user' &&
      message.name !== 'ai_context' &&
      typeof message.content === 'string' &&
      message.content.trim().length > 0
    ) {
      return message;
    }
  }
  return null;
}

function lastAssistantContent(messages: AiRunMessage[]): AiRunMessage | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (
      message.role === 'assistant' &&
      typeof message.content === 'string' &&
      message.content.trim().length > 0
    ) {
      return message;
    }
  }
  return null;
}

function timestampOf(value: string | null | undefined): Date {
  const parsed = value ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date();
}

function fallbackContentForRun(run: AiRunState, locale: AiLocale): string {
  const copy = aiCopy(locale);
  if (run.status === 'failed') return run.error?.message ?? copy.failed;
  if (run.status === 'cancelled') return copy.cancelled;
  return '';
}

/**
 * Convierte el detalle persistido de una conversación en mensajes de UI.
 *
 * El backend guarda el prompt completo de cada corrida (system, contexto
 * sintético e historial reenviado). Para restaurar la UI tomamos de cada
 * corrida solo su turno de usuario y su respuesta final, evitando duplicar
 * el historial entre corridas.
 */
export function mapConversationToChat(
  detail: AiConversationDetail,
  pendingApprovalsByRun: Record<string, AgentApproval[]> = {},
  locale: AiLocale = 'es'
): RestoredConversationChat {
  const messages: ChatMessage[] = [];
  let activeRunId: string | null = null;
  let activeAssistantId: string | null = null;
  let approvals: AgentApproval[] = [];

  for (const entry of detail.runs) {
    const { run } = entry;
    const userMessage = lastUserMessage(entry.messages);
    const assistantMessage = lastAssistantContent(entry.messages);
    const pending = pendingApprovalsByRun[run.id] ?? [];
    const shouldRenderAssistant =
      Boolean(assistantMessage) ||
      pending.length > 0 ||
      run.status !== 'completed';

    if (!userMessage && !shouldRenderAssistant) continue;

    if (userMessage) {
      messages.push({
        id: `${run.id}_user`,
        role: 'user',
        content: userMessage.content ?? '',
        timestamp: timestampOf(userMessage.createdAt ?? run.createdAt),
        status: 'sent',
      });
    }

    if (shouldRenderAssistant) {
      const assistantId = `${run.id}_assistant`;
      const steps = normalizeServerSteps(run.steps, run.id, locale);

      for (const approval of pending) {
        const stepId =
          approval.toolCallId || `${assistantId}_approval_${approval.id}`;
        if (steps.some((step) => step.id === stepId)) continue;
        steps.push({
          id: stepId,
          kind: 'action',
          label: toolLabel(approval.toolName, locale),
          detail: aiCopy(locale).approvalRequired,
          status: 'pending',
        });
      }

      messages.push({
        id: assistantId,
        role: 'assistant',
        content:
          assistantMessage?.content ?? fallbackContentForRun(run, locale),
        timestamp: timestampOf(
          assistantMessage?.createdAt ?? run.completedAt ?? run.updatedAt
        ),
        status: 'sent',
        runId: run.id,
        steps,
        isRunning: false,
        ...(pending.length > 0 ? { approvals: pending } : {}),
      });

      if (pending.length > 0) {
        activeRunId = run.id;
        activeAssistantId = assistantId;
        approvals = pending;
      }
    }
  }

  if (
    activeRunId === null &&
    detail.runs.length > 0 &&
    detail.runs[detail.runs.length - 1].run.status === 'awaiting_approval'
  ) {
    const lastRun = detail.runs[detail.runs.length - 1].run;
    activeRunId = lastRun.id;
    const lastAssistant = [...messages]
      .reverse()
      .find((message) => message.role === 'assistant');
    activeAssistantId = lastAssistant?.id ?? null;
  }

  return {
    messages,
    activeRunId,
    activeAssistantId,
    approvals,
  };
}
