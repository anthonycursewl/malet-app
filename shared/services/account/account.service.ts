import { MALET_API_URL } from '../../config/malet.config';
import { secureFetch, SecureFetchResponse } from '../../http/secureFetch';

export interface DeleteMyAccountResponse {
    success: boolean;
    /** `true` si la cuenta ya estaba eliminada (operación idempotente). */
    already_deleted?: boolean;
}

/**
 * Borra la cuenta del usuario autenticado.
 *
 * Usa `secureFetch`, por lo que adjunta automáticamente el token de sesión
 * actual y respeta el manejo común de errores/expiración de Malet.
 */
export function deleteMyAccount(): Promise<
    SecureFetchResponse<DeleteMyAccountResponse>
> {
    return secureFetch<DeleteMyAccountResponse>({
        url: `${MALET_API_URL}/users/me`,
        method: 'DELETE',
    });
}

export const accountService = {
    deleteMyAccount,
};
