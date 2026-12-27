import { create } from 'zustand';

import {
  Subscription,
  SubscriptionIconFile,
  SubscriptionInput,
  SubscriptionSummary,
  SubscriptionUpdateInput,
  UpcomingSubscription,
} from '../entities/Subscription';
import {
  subscriptionsService,
  unwrapSubscription,
  unwrapSubscriptionSummary,
} from '../services/subscriptions/subscriptions.service';
import {
  cancelSubscriptionNotification,
  syncSubscriptionNotifications,
} from '../services/subscriptions/subscriptionNotifications';

/** Ventana en la que se reutiliza el listado sin volver a pedirlo al backend. */
const SUBSCRIPTIONS_FRESH_MS = 20_000;

/** Peticiones en vuelo: dos pantallas no disparan el mismo fetch. */
let listRequest: Promise<void> | null = null;
let summaryRequest: Promise<void> | null = null;
let upcomingRequest: Promise<void> | null = null;

interface SubscriptionsStore {
  subscriptions: Subscription[];
  summary: SubscriptionSummary | null;
  upcoming: UpcomingSubscription[];
  upcomingDays: number;
  loading: boolean;
  summaryLoading: boolean;
  upcomingLoading: boolean;
  loaded: boolean;
  summaryLoaded: boolean;
  upcomingLoaded: boolean;
  error: string | null;
  summaryError: string | null;
  upcomingError: string | null;
  lastFetchedAt: number;
  summaryLastFetchedAt: number;
  upcomingLastFetchedAt: number;

  /** Listado completo (status=all); el filtro de la UI es local. */
  loadSubscriptions: (opts?: { refresh?: boolean }) => Promise<void>;
  loadSummary: (opts?: { refresh?: boolean }) => Promise<void>;
  loadUpcoming: (opts?: { days?: number; refresh?: boolean }) => Promise<void>;
  refresh: () => Promise<void>;

  createSubscription: (
    input: SubscriptionInput
  ) => Promise<{ subscription: Subscription | null; error: string | null }>;
  updateSubscription: (
    id: string,
    input: SubscriptionUpdateInput
  ) => Promise<{ subscription: Subscription | null; error: string | null }>;
  deleteSubscription: (id: string) => Promise<{ error: string | null }>;
  restoreSubscription: (id: string) => Promise<{ error: string | null }>;
  hardDeleteSubscription: (id: string) => Promise<{ error: string | null }>;
  markCharged: (
    id: string
  ) => Promise<{ subscription: Subscription | null; error: string | null }>;

  uploadIcon: (
    file: SubscriptionIconFile
  ) => Promise<{ url: string | null; error: string | null }>;

  clearError: () => void;
}

function mergeSubscription(
  list: Subscription[],
  item: Subscription
): Subscription[] {
  const index = list.findIndex((entry) => entry.id === item.id);
  if (index === -1) return [item, ...list];
  const next = list.slice();
  next[index] = item;
  return next;
}

function removeSubscription(
  list: Subscription[],
  id: string
): Subscription[] {
  return list.filter((entry) => entry.id !== id);
}

function errorMessage(fallback: string, error: unknown): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export const useSubscriptionsStore = create<SubscriptionsStore>((set, get) => {
  /**
   * Tras una mutación: actualiza el listado, sincroniza recordatorios y
   * refresca los próximos cobros solo si esa sección ya estaba cargada.
   */
  const afterMutation = (item: Subscription | null, id?: string): void => {
    const dropFromUpcoming =
      id ?? (item && item.status !== 'active' ? item.id : undefined);

    set((state) => {
      const subscriptions = item
        ? mergeSubscription(state.subscriptions, item)
        : id
          ? removeSubscription(state.subscriptions, id)
          : state.subscriptions;
      const upcoming = dropFromUpcoming
        ? state.upcoming.filter((entry) => entry.id !== dropFromUpcoming)
        : state.upcoming;
      return { subscriptions, upcoming };
    });

    if (id) {
      void cancelSubscriptionNotification(id);
    }
    void syncSubscriptionNotifications(get().subscriptions);
    if (get().summaryLoaded) {
      void get().loadSummary({ refresh: true });
    }
    if (get().upcomingLoaded) {
      void get().loadUpcoming({ refresh: true });
    }
  };

  /**
   * Si una mutación responde sin recurso, se recarga el listado para no
   * dejar la UI con datos viejos. La deduplicación evita peticiones dobles.
   */
  const reloadAfterUnknownResponse = async (): Promise<void> => {
    await get().loadSubscriptions({ refresh: true });
    if (get().summaryLoaded) {
      await get().loadSummary({ refresh: true });
    }
    if (get().upcomingLoaded) {
      await get().loadUpcoming({ refresh: true });
    }
  };

  return {
    subscriptions: [],
    summary: null,
    upcoming: [],
    upcomingDays: 7,
    loading: false,
    summaryLoading: false,
    upcomingLoading: false,
    loaded: false,
    summaryLoaded: false,
    upcomingLoaded: false,
    error: null,
    summaryError: null,
    upcomingError: null,
    lastFetchedAt: 0,
    summaryLastFetchedAt: 0,
    upcomingLastFetchedAt: 0,

    loadSubscriptions: async (opts) => {
      const refresh = opts?.refresh ?? false;
      const state = get();

      if (listRequest) return listRequest;
      if (
        !refresh &&
        state.loaded &&
        Date.now() - state.lastFetchedAt < SUBSCRIPTIONS_FRESH_MS
      ) {
        return;
      }

      set({ loading: true, error: null });
      listRequest = (async () => {
        try {
          const { error, response } =
            await subscriptionsService.getSubscriptions('all');
          if (error) throw new Error(error);
          const data = response?.data ?? [];
          set({
            subscriptions: data,
            loaded: true,
            loading: false,
            lastFetchedAt: Date.now(),
            error: null,
          });
          // Programa/reprograma los recordatorios con los datos frescos.
          void syncSubscriptionNotifications(data);
        } catch (error) {
          set({
            loading: false,
            error: errorMessage(
              'No se pudieron cargar las suscripciones',
              error
            ),
          });
        } finally {
          listRequest = null;
        }
      })();

      return listRequest;
    },

    loadSummary: async (opts) => {
      const refresh = opts?.refresh ?? false;
      const state = get();

      if (summaryRequest) return summaryRequest;
      if (
        !refresh &&
        state.summaryLoaded &&
        Date.now() - state.summaryLastFetchedAt < SUBSCRIPTIONS_FRESH_MS
      ) {
        return;
      }

      set({ summaryLoading: true, summaryError: null });
      summaryRequest = (async () => {
        try {
          const { error, response } =
            await subscriptionsService.getSummary();
          if (error) throw new Error(error);
          const summary = unwrapSubscriptionSummary(response);
          if (!summary) {
            throw new Error('El servidor no devolvió el resumen');
          }
          set({
            summary,
            summaryLoaded: true,
            summaryLoading: false,
            summaryLastFetchedAt: Date.now(),
            summaryError: null,
          });
        } catch (error) {
          set({
            summaryLoading: false,
            summaryError: errorMessage(
              'No se pudo cargar el resumen de suscripciones',
              error
            ),
          });
        } finally {
          summaryRequest = null;
        }
      })();

      return summaryRequest;
    },

    loadUpcoming: async (opts) => {
      const refresh = opts?.refresh ?? false;
      const days = opts?.days ?? get().upcomingDays;
      const state = get();
      const sameWindow = days === state.upcomingDays;

      if (upcomingRequest) return upcomingRequest;
      if (
        !refresh &&
        sameWindow &&
        state.upcomingLoaded &&
        Date.now() - state.upcomingLastFetchedAt < SUBSCRIPTIONS_FRESH_MS
      ) {
        return;
      }

      set({ upcomingLoading: true, upcomingError: null, upcomingDays: days });
      upcomingRequest = (async () => {
        try {
          const { error, response } =
            await subscriptionsService.getUpcoming(days);
          if (error) throw new Error(error);
          set({
            upcoming: response?.data ?? [],
            upcomingDays: days,
            upcomingLoaded: true,
            upcomingLoading: false,
            upcomingLastFetchedAt: Date.now(),
            upcomingError: null,
          });
        } catch (error) {
          set({
            upcomingLoading: false,
            upcomingError: errorMessage(
              'No se pudieron cargar los próximos cobros',
              error
            ),
          });
        } finally {
          upcomingRequest = null;
        }
      })();

      return upcomingRequest;
    },

    refresh: async () => {
      await Promise.all([
        get().loadSubscriptions({ refresh: true }),
        get().loadSummary({ refresh: true }),
        get().loadUpcoming({ refresh: true }),
      ]);
    },

    createSubscription: async (input) => {
      try {
        const { error, response } =
          await subscriptionsService.createSubscription(input);
        if (error) return { subscription: null, error };
        const subscription = unwrapSubscription(response);
        if (subscription) {
          afterMutation(subscription);
          return { subscription, error: null };
        }
        await reloadAfterUnknownResponse();
        return { subscription: null, error: get().error };
      } catch (error) {
        return {
          subscription: null,
          error: errorMessage('No se pudo crear la suscripción', error),
        };
      }
    },

    updateSubscription: async (id, input) => {
      try {
        const { error, response } = await subscriptionsService.updateSubscription(
          id,
          input
        );
        if (error) return { subscription: null, error };
        const subscription = unwrapSubscription(response);
        if (subscription) {
          afterMutation(subscription);
          return { subscription, error: null };
        }
        await reloadAfterUnknownResponse();
        return { subscription: null, error: get().error };
      } catch (error) {
        return {
          subscription: null,
          error: errorMessage('No se pudo actualizar la suscripción', error),
        };
      }
    },

    deleteSubscription: async (id) => {
      try {
        const { error, response } =
          await subscriptionsService.deleteSubscription(id);
        if (error) return { error };
        const subscription = unwrapSubscription(response);
        // Si el backend devuelve la suscripción cancelada, se conserva en el
        // filtro "Canceladas"; un 2xx vacío significa que ya no está.
        if (subscription) {
          afterMutation(subscription);
        } else {
          afterMutation(null, id);
        }
        return { error: null };
      } catch (error) {
        return {
          error: errorMessage('No se pudo eliminar la suscripción', error),
        };
      }
    },

    restoreSubscription: async (id) => {
      try {
        const { error, response } =
          await subscriptionsService.restoreSubscription(id);
        if (error) return { error };
        const subscription = unwrapSubscription(response);
        if (subscription) {
          afterMutation(subscription);
        } else {
          await reloadAfterUnknownResponse();
        }
        return { error: get().error };
      } catch (error) {
        return {
          error: errorMessage('No se pudo restaurar la suscripción', error),
        };
      }
    },

    hardDeleteSubscription: async (id) => {
      try {
        const { error } = await subscriptionsService.hardDeleteSubscription(id);
        if (error) return { error };
        afterMutation(null, id);
        return { error: null };
      } catch (error) {
        return {
          error: errorMessage('No se pudo eliminar la suscripción', error),
        };
      }
    },

    markCharged: async (id) => {
      try {
        const { error, response } = await subscriptionsService.markCharged(id);
        if (error) return { subscription: null, error };
        const subscription = unwrapSubscription(response);
        if (subscription) {
          afterMutation(subscription);
          return { subscription, error: null };
        }
        await reloadAfterUnknownResponse();
        return { subscription: null, error: get().error };
      } catch (error) {
        return {
          subscription: null,
          error: errorMessage('No se pudo marcar la suscripción como cobrada', error),
        };
      }
    },

    uploadIcon: async (file) => {
      try {
        const { error, response } = await subscriptionsService.uploadIcon(file);
        if (error) return { url: null, error };
        if (!response?.url) {
          return { url: null, error: 'El servidor no devolvió la URL del icono' };
        }
        return { url: response.url, error: null };
      } catch (error) {
        return {
          url: null,
          error: errorMessage('No se pudo subir el icono', error),
        };
      }
    },

    clearError: () =>
      set({ error: null, summaryError: null, upcomingError: null }),
  };
});
