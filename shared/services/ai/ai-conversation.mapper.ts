import type {
  AgentApproval,
  AgentStep,
  ChatMessage,
} from '@/shared/services/ai/ai.types';
import type { AiConversationDetail } from '@/shared/services/ai/ai-conversations.service';
import type { AiRunMessage } from '@/shared/services/ai/ai-runs.service';

const TOOL_LABELS: Record<string, string> = {
  get_accounts: 'Cuentas',
  get_subscriptions: 'Suscripciones',
  get_upcoming_charges: 'Próximos cobros',
  search_notes: 'Notas',
};

function toolLabel(name: string): string {
  return TOOL_LABELS[name] ?? name;
}

export interface RestoredConversationChat {
  messages: ChatMessage[];
  activeRunId: string | null;
  activeAssistantId: string | null;
  approvals: AgentApproval[];
}

function toChatSteps(steps: unknown, runId: string): AgentStep[] {
  if (!Array.isArray(steps)) return [];

  return steps.map((step, index) => {
    const value = (step ?? {}) as {
      type?: string;
      name?: string;
      status?: string;
      durationMs?: number;
      error?: string;
    };
    const failed = value.status === 'error';
    return {
      id: `${runId}_step_${index}`,
      kind: 'tool',
      label: toolLabel(value.name ?? 'Tool'),
      detail: failed ? value.error ?? 'La tool falló' : 'Listo',
      status: failed ? 'error' : 'done',
      durationMs: value.durationMs,
    };
  });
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
  pendingApprovalsByRun: Record<string, AgentApproval[]> = {}
): RestoredConversationChat {
  const messages: ChatMessage[] = [];
  let activeRunId: string | null = null;
  let activeAssistantId: string | null = null;
  let approvals: AgentApproval[] = [];

  for (const entry of detail.runs) {
    const { run } = entry;
    const userMessage = lastUserMessage(entry.messages);
    const assistantMessage = lastAssistantContent(entry.messages);

    if (!userMessage && !assistantMessage) continue;

    if (userMessage) {
      messages.push({
        id: `${run.id}_user`,
        role: 'user',
        content: userMessage.content ?? '',
        timestamp: timestampOf(userMessage.createdAt ?? run.createdAt),
        status: 'sent',
      });
    }

    if (assistantMessage || run.status === 'awaiting_approval') {
      const assistantId = `${run.id}_assistant`;
      const pending = pendingApprovalsByRun[run.id] ?? [];
      messages.push({
        id: assistantId,
        role: 'assistant',
        content: assistantMessage?.content ?? '',
        timestamp: timestampOf(
          assistantMessage?.createdAt ?? run.completedAt ?? run.updatedAt
        ),
        status: 'sent',
        steps: toChatSteps(run.steps, run.id),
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
