import { MALET_API_URL } from '../../config/malet.config';
import { HttpError, secureFetch, SecureFetchResponse } from '../../http/secureFetch';

/**
 * Respuesta común de los endpoints de verificación de correo.
 *
 * - `verify` devuelve `verified` (y un mensaje).
 * - `resend-verification` devuelve `sent` (y un mensaje).
 */
export interface EmailVerificationResponse {
    verified?: boolean;
    sent?: boolean;
    message: string;
}

/**
 * Confirmar el correo con el código de 6 dígitos.
 *
 * Nota de contrato: el DTO del backend (`VerifyEmailDto`) nombra el campo
 * `token`, aunque para la UI sea el código enviado por email. Aquí se
 * mantiene la firma `code` para la app y se traduce al nombre real del API.
 */
export function verifyEmail(
    email: string,
    code: string
): Promise<SecureFetchResponse<EmailVerificationResponse>> {
    return secureFetch<EmailVerificationResponse>({
        url: `${MALET_API_URL}/email/verify`,
        method: 'POST',
        body: { email, token: code },
    });
}

/**
 * Solicitar un nuevo código de verificación.
 * El backend limita los reenvíos a 1 cada 60 segundos.
 */
export function resendVerification(
    email: string
): Promise<SecureFetchResponse<EmailVerificationResponse>> {
    return secureFetch<EmailVerificationResponse>({
        url: `${MALET_API_URL}/email/resend-verification`,
        method: 'POST',
        body: { email },
    });
}

/**
 * Mensaje apto para la UI. Un 400/429 es un error de negocio esperable
 * (código inválido o rate limit), nunca debe cerrar la sesión.
 */
export function getEmailVerificationErrorMessage(
    httpError: HttpError | null,
    fallback = 'No pudimos completar la verificación. Inténtalo de nuevo.'
): string {
    if (!httpError) return fallback;

    if (httpError.status === 429) {
        return 'Demasiados intentos. Espera un momento antes de volver a intentarlo.';
    }
    if (httpError.status === 400) {
        return httpError.message || 'El código es inválido o expiró.';
    }
    if (httpError.status >= 500) {
        return 'El servidor no pudo procesar la solicitud. Inténtalo más tarde.';
    }

    return httpError.message || fallback;
}
