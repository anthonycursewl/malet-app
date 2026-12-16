import { fetch as expoFetch } from 'expo/fetch';
import { MALET_API_URL } from '@/shared/config/malet.config';
import { secureFetch } from '@/shared/http/secureFetch';
import { getStoredAuthToken } from '@/shared/services/auth/tokenStorage';
import { notifySessionExpired } from '@/shared/session/authEvents';
import type {
  AgentApproval,
  AgentStep,
  AiUsage,
} from '@/shared/services/ai/ai.types';

export interface AiRunStartPayload {
  messages: {
    role: 'system' | 'user' | 'assistant';
    content: string;
  }[];
  providerConfigId?: string;
  model?: string;
  conversationId?: string;
  maxTokens?: number;
  temperature?: number;
  locale?: 'es' | 'en';
}

export interface AiRunEvent {
  type: string;
  runId: string;
  createdAt: string;
  delta?: string;
  toolCallId?: string;
  name?: string;
  input?: Record<string, unknown>;
  status?: string;
  durationMs?: number;
  output?: unknown;
  error?: string;
  approvalId?: string;
  arguments?: Record<string, unknown>;
  finishReason?: string;
  content?: string;
  usage?: AiUsage;
  steps?: AgentStep[];
  code?: string;
  message?: string;
  reason?: string;
  provider?: string;
  format?: string;
  model?: string;
}

export interface AiRunMessage {
  id: string;
  sequence: number;
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  reasoning: string | null;
  toolCallId: string | null;
  toolCalls: {
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  }[] | null;
  name: string | null;
  createdAt: string;
}

export interface AiRunApproval {
  id: string;
  toolCallId: string;
  toolName: string;
  arguments: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected';
  decision: 'approve' | 'reject' | null;
  reason: string | null;
  createdAt: string;
  decidedAt: string | null;
  executedAt: string | null;
}

export interface AiRunState {
  id: string;
  status:
    | 'running'
    | 'awaiting_approval'
    | 'completed'
    | 'failed'
    | 'cancelled';
  provider: string;
  format: string;
  model: string;
  providerConfigId: string | null;
  conversationId?: string | null;
  locale: 'es' | 'en' | null;
  usage: AiUsage;
  toolCalls: number;
  finishReason: string | null;
  error: { code: string; message: string } | null;
  steps: AgentStep[];
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface AiRunDetail {
  runId: string;
  state: AiRunState;
  messages: AiRunMessage[];
  pendingApprovals: AiRunApproval[];
}

function normalizeApproval(approval: AiRunApproval): AgentApproval {
  return {
    id: approval.id,
    toolCallId: approval.toolCallId,
    toolName: approval.toolName,
    arguments: approval.arguments,
    status: approval.status,
  };
}

async function errorFromResponse(response: any): Promise<Error> {
  let message = `El agente respondió ${response.status}`;
  try {
    const text = await response.text();
    if (text) {
      try {
        const body = JSON.parse(text);
        message = body?.message ?? body?.error?.message ?? message;
      } catch {
        message = text;
      }
    }
  } catch {
    // ignore body parse errors
  }
  return new Error(message);
}

function parseSseFrame(frame: string): AiRunEvent | null {
  const data = frame
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .join('\n');

  if (!data) return null;
  try {
    return JSON.parse(data) as AiRunEvent;
  } catch {
    return null;
  }
}

async function consumeSse(
  response: any,
  onEvent: (event: AiRunEvent) => void
): Promise<void> {
  const reader = response.body?.getReader?.();
  if (!reader) {
    throw new Error('El streaming no está disponible en este dispositivo.');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let boundary = buffer.indexOf('\n\n');
    while (boundary >= 0) {
      const frame = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const event = parseSseFrame(frame);
      if (event) onEvent(event);
      boundary = buffer.indexOf('\n\n');
    }
  }

  const tail = parseSseFrame(buffer);
  if (tail) onEvent(tail);
}

export async function streamRun(
  payload: AiRunStartPayload,
  onEvent: (event: AiRunEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const token = await getStoredAuthToken();
  const response = await expoFetch(`${MALET_API_URL}/ai/runs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      Authorization: `Bearer ${token ?? ''}`,
    },
    body: JSON.stringify({ ...payload, stream: true }),
    signal,
  });

  if (response.status === 401) notifySessionExpired();
  if (!response.ok) throw await errorFromResponse(response);
  await consumeSse(response, onEvent);
}

export async function resumeRunStream(
  runId: string,
  approvalId: string,
  decision: 'approve' | 'reject',
  onEvent: (event: AiRunEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const token = await getStoredAuthToken();
  const response = await expoFetch(
    `${MALET_API_URL}/ai/runs/${runId}/approvals/${approvalId}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        Authorization: `Bearer ${token ?? ''}`,
      },
      body: JSON.stringify({ decision, stream: true }),
      signal,
    }
  );

  if (response.status === 401) notifySessionExpired();
  if (!response.ok) throw await errorFromResponse(response);
  await consumeSse(response, onEvent);
}

export async function getRun(runId: string): Promise<AiRunDetail> {
  const { response, error } = await secureFetch<AiRunDetail>({
    url: `${MALET_API_URL}/ai/runs/${runId}`,
    method: 'GET',
  });
  if (error || !response) {
    throw new Error(error ?? 'No se pudo cargar la corrida');
  }
  return response;
}

export async function cancelRun(runId: string): Promise<AiRunDetail> {
  const { response, error } = await secureFetch<AiRunDetail>({
    url: `${MALET_API_URL}/ai/runs/${runId}/cancel`,
    method: 'POST',
  });
  if (error || !response) {
    throw new Error(error ?? 'No se pudo cancelar la corrida');
  }
  return response;
}

export function toAgentApprovals(
  approvals: AiRunApproval[]
): AgentApproval[] {
  return approvals.map(normalizeApproval);
}
