import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';

export type Conversation = { id: string; title: string; createdAt: string; updatedAt: string };

export type ConversationDetail = Conversation & {
    messages: { role: 'USER' | 'ASSISTANT'; content: string; createdAt: string }[];
};

const URL_BASE = '/api/v1/conversations';

/**
 * Historique du chatbot de la personne connectée, lu dans le backend. Les échanges y sont enregistrés par le chatbot
 * lui-même (ChatService, avec le jeton) : la page ne fait que lire et supprimer.
 */
export class ConversationService {
    /** Les 30 plus récemment utilisées, sans leurs messages. */
    public static list(): CancelablePromise<ApiData<Conversation[]>> {
        return __request(OpenAPI, { method: 'GET', url: URL_BASE });
    }

    public static get(id: string): CancelablePromise<ApiData<ConversationDetail>> {
        return __request(OpenAPI, { method: 'GET', url: URL_BASE + '/{id}', path: { id } });
    }

    public static remove(id: string): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, { method: 'DELETE', url: URL_BASE + '/{id}', path: { id } });
    }
}
