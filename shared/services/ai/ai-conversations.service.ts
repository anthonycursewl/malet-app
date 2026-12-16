import { MALET_API_URL } from '@/shared/config/malet.config';
import { secureFetch } from '@/shared/http/secureFetch';
import type {
  AiRunMessage,
  AiRunState,
} from '@/shared/services/ai/ai-runs.service';

export interface AiConversation {
  id: string;
  title: string;
  providerConfigId: string | null;
  model: string | null;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string | null;
  archivedAt: string | null;
}

export interface AiConversationRun {
  run: AiRunState;
  messages: AiRunMessage[];
}

export interface AiConversationDetail {
  conversation: AiConversation;
  runs: AiConversationRun[];
  messages: AiRunMessage[];
}

export interface CreateAiConversationPayload {
  title?: string;
  providerConfigId?: string;
  model?: string;
}

export interface UpdateAiConversationPayload {
  title?: string;
  archived?: boolean;
  providerConfigId?: string | null;
  model?: string | null;
}

export interface ListAiConversationsOptions {
  includeArchived?: boolean;
  limit?: number;
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  body?: unknown
): Promise<T> {
  const { response, error } = await secureFetch<T>({
    url: `${MALET_API_URL}${path}`,
    method,
    body,
  });

  if (error || !response) {
    throw new Error(error ?? 'No se pudo completar la solicitud');
  }

  return response;
}

export async function listAiConversations(
  options: ListAiConversationsOptions = {}
): Promise<AiConversation[]> {
  const params: string[] = [];
  if (options.includeArchived) params.push('includeArchived=true');
  if (options.limit) params.push(`limit=${options.limit}`);
  const query = params.length > 0 ? `?${params.join('&')}` : '';

  const response = await request<{ conversations: AiConversation[] }>(
    `/ai/conversations${query}`,
    'GET'
  );
  return response.conversations;
}

export function createAiConversation(
  payload: CreateAiConversationPayload = {}
): Promise<AiConversation> {
  return request<AiConversation>('/ai/conversations', 'POST', payload);
}

export function getAiConversation(
  conversationId: string
): Promise<AiConversationDetail> {
  return request<AiConversationDetail>(
    `/ai/conversations/${conversationId}`,
    'GET'
  );
}

export function updateAiConversation(
  conversationId: string,
  payload: UpdateAiConversationPayload
): Promise<AiConversation> {
  return request<AiConversation>(
    `/ai/conversations/${conversationId}`,
    'PATCH',
    payload
  );
}

export function deleteAiConversation(
  conversationId: string
): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(
    `/ai/conversations/${conversationId}`,
    'DELETE'
  );
}
