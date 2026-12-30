/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
 
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class InformationService {
    /**
     * Liste des modèles
     * Récupère la liste des modèles LLM disponibles
     * @returns any Liste des modèles
     * @throws ApiError
     */
    public static getModels(): CancelablePromise<{
        current_model?: string;
        models?: Array<string>;
        provider?: string;
    }> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/models',
        });
    }
}
