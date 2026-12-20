import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';

/** Ce que l'enseignant choisit pour le cours généré ; à défaut, le serveur prend ce que l'IA a proposé. */
export interface GeneratedCourseMeta {
    title?: string;
    description?: string;
    category?: string;
    photoUrl?: string | null;
}

/** La génération de cours par l'IA (le suivi du job est dans useAIGenerate). */
export class GenerationService {
    /**
     * Crée le cours d'une génération terminée, une seule fois (409 ensuite). Ses éléments ont la source IA et sont à
     * valider : le cours ne se publie qu'une fois relu.
     */
    public static createCourse(jobId: string, meta: GeneratedCourseMeta): CancelablePromise<ApiData<{ id: number; title?: string }>> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/courses/generate-ai/jobs/{jobId}/course',
            path: { jobId },
            body: meta,
            mediaType: 'application/json',
        });
    }
}
