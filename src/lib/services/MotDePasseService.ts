import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

/** Changement du mot de passe par la personne connectée (MotDePasseController du backend). */
export interface ChangementMotDePasse {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
}

export class MotDePasseService {
    /**
     * Le serveur vérifie le mot de passe actuel et la règle du mot de passe fort. Un refus arrive en ApiError (400),
     * dont le message dit la raison (getApiErrorMessage).
     */
    public static changer(demande: ChangementMotDePasse): CancelablePromise<{ success: boolean; message?: string }> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/users/me/password',
            body: demande,
            mediaType: 'application/json',
        });
    }
}
