import { MALET_API_URL } from '../../config/malet.config';
import {
  Subscription,
  SubscriptionIconFile,
  SubscriptionInput,
  SubscriptionStatusFilter,
  SubscriptionSummary,
  SubscriptionUpdateInput,
  UpcomingSubscription,
} from '../../entities/Subscription';
import { secureFetch, SecureFetchResponse } from '../../http/secureFetch';

const SUBSCRIPTIONS = `${MALET_API_URL}/subscriptions`;

/**
 * Algunos endpoints devuelven el recurso directamente y otros bajo `{ data }`.
 * El contrato de creación/edición no lo fija, así que se aceptan ambos.
 */
export type SubscriptionMutationResponse =
  | Subscription
  | { data: Subscription };

export interface SubscriptionsListResponse {
  data: Subscription[];
}

export interface UpcomingSubscriptionsResponse {
  data: UpcomingSubscription[];
}

export type SubscriptionSummaryResponse =
  | SubscriptionSummary
  | { data: SubscriptionSummary };

export interface SubscriptionIconUploadResponse {
  url: string;
}

/** DELETE/restore pueden responder 2xx sin cuerpo. */
async function requestVoid(
  opts: { url: string; method: 'DELETE' | 'PUT' | 'POST' }
): Promise<SecureFetchResponse<null>> {
  const res = await secureFetch<null>(opts);
  if (res.httpError?.code === 'EMPTY_RESPONSE') {
    return { error: null, response: null, httpError: null };
  }
  return res;
}

export const subscriptionsService = {
  getSubscriptions: (status: SubscriptionStatusFilter = 'all') =>
    secureFetch<SubscriptionsListResponse>({
      url: `${SUBSCRIPTIONS}?status=${encodeURIComponent(status)}`,
      method: 'GET',
    }),

  getSummary: () =>
    secureFetch<SubscriptionSummaryResponse>({
      url: `${SUBSCRIPTIONS}/summary`,
      method: 'GET',
    }),

  getUpcoming: (days = 7) =>
    secureFetch<UpcomingSubscriptionsResponse>({
      url: `${SUBSCRIPTIONS}/upcoming?days=${encodeURIComponent(String(days))}`,
      method: 'GET',
    }),

  createSubscription: (body: SubscriptionInput) =>
    secureFetch<SubscriptionMutationResponse>({
      url: SUBSCRIPTIONS,
      method: 'POST',
      body,
    }),

  updateSubscription: (id: string, body: SubscriptionUpdateInput) =>
    secureFetch<SubscriptionMutationResponse>({
      url: `${SUBSCRIPTIONS}/${encodeURIComponent(id)}`,
      method: 'PUT',
      body,
    }),

  deleteSubscription: async (id: string) => {
    const res = await secureFetch<SubscriptionMutationResponse>({
      url: `${SUBSCRIPTIONS}/${encodeURIComponent(id)}`,
      method: 'DELETE',
    });
    // Un 2xx sin cuerpo sigue siendo un borrado exitoso.
    if (res.httpError?.code === 'EMPTY_RESPONSE') {
      return { error: null, response: null, httpError: null };
    }
    return res;
  },

  restoreSubscription: async (id: string) => {
    const res = await secureFetch<SubscriptionMutationResponse>({
      url: `${SUBSCRIPTIONS}/${encodeURIComponent(id)}/restore`,
      method: 'PUT',
    });
    if (res.httpError?.code === 'EMPTY_RESPONSE') {
      return { error: null, response: null, httpError: null };
    }
    return res;
  },

  hardDeleteSubscription: (id: string) =>
    requestVoid({
      url: `${SUBSCRIPTIONS}/${encodeURIComponent(id)}/hard`,
      method: 'DELETE',
    }),

  markCharged: (id: string) =>
    secureFetch<SubscriptionMutationResponse>({
      url: `${SUBSCRIPTIONS}/${encodeURIComponent(id)}/mark-charged`,
      method: 'POST',
    }),

  /** Sube el icono (multipart `file`) y devuelve su URL definitiva. */
  uploadIcon: (file: SubscriptionIconFile) => {
    const body = new FormData();
    // React Native acepta `{ uri, name, type }`; el DOM usa un Blob/File.
    body.append('file', (file.file ?? file) as unknown as Blob);

    return secureFetch<SubscriptionIconUploadResponse>({
      url: `${SUBSCRIPTIONS}/icon`,
      method: 'POST',
      body,
      config: { timeout: 60000 },
    });
  },
};

/** Normaliza la respuesta de mutación al recurso plano. */
export function unwrapSubscription(
  response: SubscriptionMutationResponse | null | undefined
): Subscription | null {
  if (!response) return null;
  if ('data' in response && response.data) return response.data;
  if ('id' in response) return response;
  return null;
}

/** Acepta el resumen directo o envuelto en `{ data }`. */
export function unwrapSubscriptionSummary(
  response: SubscriptionSummaryResponse | null | undefined
): SubscriptionSummary | null {
  if (!response) return null;
  if ('data' in response && response.data) return response.data;
  if ('counts' in response && response.counts) return response;
  return null;
}
