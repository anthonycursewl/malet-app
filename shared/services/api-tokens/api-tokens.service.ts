import { MALET_API_URL } from '../../config/malet.config';
import {
    ApiScopeGroupsResponse,
    ApiToken,
    ApiTokensListResponse,
    CreateApiTokenInput,
    CreatedApiToken,
} from '../../entities/ApiToken';
import { secureFetch } from '../../http/secureFetch';

const API_TOKENS = `${MALET_API_URL}/api-tokens`;

/**
 * Cliente de tokens de API / MCP.
 * Sigue el patrón de `secureFetch`: devuelve `{ response, error, httpError }`
 * sin lanzar. Un 401 dispara el cierre de sesión global; un 403 solo se
 * reporta como error de permisos y no cierra la sesión.
 */
export const apiTokensService = {
    /** Catálogo de scopes que el backend permite conceder. */
    listScopes: () =>
        secureFetch<ApiScopeGroupsResponse>({
            url: `${API_TOKENS}/scopes`,
            method: 'GET',
        }),

    /** Tokens del usuario, incluidos los revocados. */
    list: () =>
        secureFetch<ApiTokensListResponse>({
            url: API_TOKENS,
            method: 'GET',
        }),

    /** Crea un token y devuelve su valor en claro una única vez. */
    create: (body: CreateApiTokenInput) =>
        secureFetch<CreatedApiToken>({
            url: API_TOKENS,
            method: 'POST',
            body,
        }),

    /** Revoca un token (el backend lo marca con `revoked_at`). */
    revoke: (id: string) =>
        secureFetch<ApiToken>({
            url: `${API_TOKENS}/${encodeURIComponent(id)}`,
            method: 'DELETE',
        }),
};
