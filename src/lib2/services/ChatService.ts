/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
 
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class ChatService {
    /**
     * Endpoint principal pour interagir avec les assistants IA éducatifs.
     * Posez une question à l'assistant IA éducatif
     * @param body
     * @param token jeton de la personne connectée : le chatbot fait alors lire et enregistrer la conversation par le
     * backend. Donné à cet appel seulement, jamais aux autres services de lib2.
     * @returns any Réponse de l'assistant
     * @throws ApiError
     */
    public static postChat(
        body: {
            course_context?: string;
            difficulty_level?: 'beginner' | 'intermediate' | 'advanced';
            discipline: 'mathematics' | 'physics' | 'computer_science' | 'life_sciences' | 'databases' | 'artificial_intelligence' | 'general';
            question: string;
            user_id?: string;
            user_role: 'student' | 'teacher' | 'admin';
            /** Conversation à continuer, avec un jeton seulement. */
            conversation_id?: string;
            /** Sans jeton : les messages précédents. */
            conversation_history?: Array<{ role: 'user' | 'assistant'; content: string }>;
        },
        token?: string,
    ): CancelablePromise<{
        agent_type?: string;
        answer?: string;
        confidence_score?: number;
        follow_up_questions?: Array<string>;
        sources?: Array<string>;
        suggested_resources?: Array<string>;
        /** Conversation où l'échange est enregistré. Absente sans jeton, ou si le backend n'a pas répondu. */
        conversation_id?: string | null;
    }> {
        return __request({ ...OpenAPI, TOKEN: token || undefined }, {
            method: 'POST',
            url: '/chat',
            body: body,
            mediaType: 'application/json',
            errors: {
                400: `Requête invalide`,
                401: `Session expirée`,
                404: `Conversation inexistante`,
                500: `Erreur interne du serveur`,
            },
        });
    }
}
