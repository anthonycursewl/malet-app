import { MALET_API_URL } from '@/shared/config/malet.config';
import { secureFetch } from '@/shared/http/secureFetch';

export type AiApiFormat = 'openai' | 'anthropic';

export type AiProviderKind =
  | 'openai'
  | 'gemini'
  | 'anthropic'
  | 'openrouter'
  | 'opencode'
  | 'opencode-go'
  | 'groq'
  | 'ollama'
  | 'openai-compatible';

export interface AiProviderCatalogItem {
  kind: AiProviderKind;
  label: string;
  description: string;
  formats: AiApiFormat[];
  defaultFormat: AiApiFormat;
  baseUrls: Partial<Record<AiApiFormat, string>>;
  defaultBaseUrl: string;
  defaultModel: string;
  defaultModels?: Partial<Record<AiApiFormat, string>>;
  docsUrl: string;
  requiresBaseUrl?: boolean;
  supportsTools: boolean;
}

export interface AiProviderConnection {
  id: string;
  userId: string;
  provider: AiProviderKind;
  format: AiApiFormat;
  label: string;
  model: string;
  baseUrl: string | null;
  isDefault: boolean;
  apiKeyLast4: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiProvidersResponse {
  catalog: AiProviderCatalogItem[];
  connections: AiProviderConnection[];
}

export interface AiModelInfo {
  id: string;
  name?: string;
  contextWindow?: number;
  supportsTools?: boolean;
}

export interface AiProviderTestResult {
  ok: boolean;
  models?: AiModelInfo[];
  error?: string;
}

export interface ConnectAiProviderPayload {
  provider: AiProviderKind;
  format: AiApiFormat;
  label: string;
  apiKey: string;
  model: string;
  baseUrl?: string;
  isDefault?: boolean;
}

export interface UpdateAiProviderPayload {
  format?: AiApiFormat;
  label?: string;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  isDefault?: boolean;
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

export function getAiProviders(): Promise<AiProvidersResponse> {
  return request<AiProvidersResponse>('/ai/providers', 'GET');
}

export function getAiProviderCatalog(): Promise<{
  data: AiProviderCatalogItem[];
}> {
  return request<{ data: AiProviderCatalogItem[] }>(
    '/ai/providers/catalog',
    'GET'
  );
}

export function connectAiProvider(
  payload: ConnectAiProviderPayload
): Promise<AiProviderConnection> {
  return request<AiProviderConnection>('/ai/providers', 'POST', payload);
}

export function updateAiProvider(
  id: string,
  payload: UpdateAiProviderPayload
): Promise<AiProviderConnection> {
  return request<AiProviderConnection>(
    `/ai/providers/${id}`,
    'PATCH',
    payload
  );
}

export function deleteAiProvider(id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(
    `/ai/providers/${id}`,
    'DELETE'
  );
}

export function testAiProvider(id: string): Promise<AiProviderTestResult> {
  return request<AiProviderTestResult>(
    `/ai/providers/${id}/test`,
    'POST'
  );
}

export function getAiProviderModels(
  id: string
): Promise<{ data: AiModelInfo[] }> {
  return request<{ data: AiModelInfo[] }>(
    `/ai/providers/${id}/models`,
    'GET'
  );
}
