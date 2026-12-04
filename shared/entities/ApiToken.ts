/**
 * Entidades de los tokens de API de Malet.
 * Contrato: `/api-tokens` (Bearer JWT de sesión).
 *
 * El token en claro solo llega una vez, en la respuesta de creación.
 */

/** Definición de un permiso devuelta por `GET /api-tokens/scopes`. */
export interface ApiScopeDefinition {
    value: string;
    label: string;
    description: string;
}

/** Grupo de permisos del catálogo (notas, ventas, etc.). */
export interface ApiScopeGroup {
    id: string;
    label: string;
    description: string;
    scopes: ApiScopeDefinition[];
}

/** Catálogo completo de permisos disponibles. */
export interface ApiScopeGroupsResponse {
    groups: ApiScopeGroup[];
}

/** Metadatos de un token. Nunca incluye el valor en claro. */
export interface ApiToken {
    id: string;
    name: string;
    /** Primeros caracteres del token, para reconocerlo visualmente. */
    token_prefix: string;
    scopes: string[];
    expires_at: string | null;
    last_used_at: string | null;
    revoked_at: string | null;
    created_at: string;
}

/** Respuesta de creación: incluye el token en claro por única vez. */
export interface CreatedApiToken extends ApiToken {
    token: string;
}

/** Body de `POST /api-tokens` (CreateApiTokenDto del backend). */
export interface CreateApiTokenInput {
    name: string;
    scopes: string[];
    /** `undefined` = sin expiración. Rango válido: 1..3650. */
    expires_in_days?: number;
}

/** Respuesta de `GET /api-tokens`. */
export interface ApiTokensListResponse {
    data: ApiToken[];
}
