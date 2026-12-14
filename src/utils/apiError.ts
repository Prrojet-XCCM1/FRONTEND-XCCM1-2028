import { ApiError } from '@/lib/core/ApiError';

/** Le message du serveur s'il y en a un : il dit pourquoi la demande est refusée. */
export const getApiErrorMessage = (error: unknown, fallback: string): string => {
    if (error instanceof ApiError) {
        const body = error.body;
        if (body && typeof body === 'object') {
            // « message » peut n'être que « Accès refusé » ou « Erreur de validation » : la raison est à côté
            return body.error || Object.values(body.errors ?? {})[0] || body.message || fallback;
        }
        if (typeof body === 'string' && body.trim()) {
            return body;
        }
    }
    return error instanceof Error && error.message ? error.message : fallback;
};
