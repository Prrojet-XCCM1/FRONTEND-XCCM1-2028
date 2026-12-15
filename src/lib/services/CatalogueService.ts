import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { CourseResponse } from '../models/CourseResponse';
import type { ApiData } from './ForumService';

export type CataloguePage = { items: CourseResponse[]; total: number; page: number; size: number };

export type CatalogueQuery = {
    /** Cherché dans le titre, la catégorie, la description, l'auteur et le contenu ; le dernier mot peut être incomplet. */
    q?: string;
    category?: string;
    /** Seulement ces cours (les favoris, par exemple). */
    ids?: number[];
    /** Commence à 0. */
    page?: number;
    size?: number;
};

/**
 * Catalogue des cours publiés, servi par Elasticsearch : la recherche et les pages se font sur le serveur, et les
 * cours arrivent sans leur contenu.
 */
export class CatalogueService {
    public static search(query: CatalogueQuery): CancelablePromise<ApiData<CataloguePage>> {
        return __request(OpenAPI, { method: 'GET', url: '/api/v1/catalogue', query });
    }
}
