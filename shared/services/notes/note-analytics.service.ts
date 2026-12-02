import { MALET_API_URL } from '../../config/malet.config';
import { NoteAnalytics } from '../../entities/NoteAnalytics';
import { HttpError, secureFetch } from '../../http/secureFetch';

const NOTES = `${MALET_API_URL}/notes`;

export interface NoteAnalyticsResult {
  data: NoteAnalytics | null;
  error: string | null;
}

/**
 * Traduce el error HTTP a un mensaje apto para la UI. El endpoint solo
 * responde al dueño de la nota, así que un 404 se trata como nota
 * inaccesible en lugar de exponer detalles del recurso.
 */
export function getNoteAnalyticsErrorMessage(
  error: HttpError | null,
  fallback = 'No pudimos cargar la analítica de la nota.'
): string {
  if (!error) return fallback;

  switch (error.code) {
    case 'NETWORK':
      return 'Sin conexión a internet. Revisa tu red e intenta de nuevo.';
    case 'TIMEOUT':
      return 'La consulta tardó demasiado. Intenta de nuevo.';
    case 'UNAUTHORIZED':
      return 'Tu sesión expiró. Vuelve a iniciar sesión.';
    case 'FORBIDDEN':
      return 'Solo el dueño de la nota puede ver su analítica.';
    case 'NOT_FOUND':
      return 'No encontramos la nota o ya no tienes acceso a su analítica.';
    case 'VALIDATION':
      return error.message || 'El rango de fechas no es válido.';
    case 'SERVER':
      return error.message || 'El servidor no pudo calcular la analítica. Intenta más tarde.';
    default:
      return error.message || fallback;
  }
}

export const noteAnalyticsService = {
  /**
   * Analítica de una nota pública para su dueño.
   * GET /notes/:id/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD
   */
  async getNoteAnalytics(
    id: string,
    from: string,
    to: string
  ): Promise<NoteAnalyticsResult> {
    const params = new URLSearchParams({ from, to });
    const { response, error, httpError } = await secureFetch<NoteAnalytics>({
      url: `${NOTES}/${encodeURIComponent(id)}/analytics?${params.toString()}`,
      method: 'GET',
    });

    if (!response) {
      return {
        data: null,
        error: getNoteAnalyticsErrorMessage(httpError, error ?? undefined),
      };
    }

    return { data: response, error: null };
  },
};
