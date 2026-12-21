import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';

export type StatutInvitation = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';

/** Une invitation à éditer un cours, telle que la montre le lien de l'e-mail. L'adresse invitée est masquée. */
export interface ApercuInvitation {
    coursId: number;
    cours: string;
    invitePar: string;
    email: string;
    statut: StatutInvitation;
    expireLe: string;
}

export class InvitationsService {
    /** Ouvert aux visiteurs : le jeton de l'e-mail suffit. */
    public static apercu(token: string): CancelablePromise<ApiData<ApercuInvitation>> {
        return __request(OpenAPI, { method: 'GET', url: '/api/invitations/token/{token}', path: { token } });
    }

    public static accepter(token: string): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, {
            method: 'POST', url: '/api/invitations/accept', body: { token }, mediaType: 'application/json',
        });
    }
}
