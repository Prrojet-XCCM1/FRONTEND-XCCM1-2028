import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';
import type { CourseResponse } from '../models/CourseResponse';

interface Auteur {
    id?: string;
    name?: string;
    image?: string;
}

/** Une version publiée du cours (CourseVersionResponse). */
export interface VersionCours {
    number: number;
    title: string;
    description?: string;
    publishedAt?: string;
    publishedBy?: Auteur;
    /** Vrai pour celle que lisent les étudiants. */
    current: boolean;
}

/** Un changement entre deux états du cours (CourseChangeResponse). */
export interface Changement {
    /** Clé de l'élément, ou du cours lui-même (titre, description, liste des parties). */
    id: string;
    /** COURS, EXERCICE ou le niveau (PARTIE, CHAPITRE...). */
    type: string;
    title?: string;
    change: 'ADDED' | 'REMOVED' | 'MODIFIED';
}

/** Un état enregistré d'un élément (RevisionResponse). */
export interface Revision {
    version: number;
    title?: string;
    introduction?: string;
    date?: string;
    author?: Auteur;
    /** Vrai pour l'état actuel du brouillon. */
    current: boolean;
    /** Texte au format de l'éditeur, sans les éléments qu'il contient. Absent dans une liste. */
    content?: any[];
}

/**
 * Historique d'un cours (CourseVersionController) : ses versions publiées, et les états de chacun de ses éléments.
 * Avec un serveur PostgreSQL, il n'y a pas d'historique : les listes sont vides.
 */
export class VersionsService {
    /** Versions publiées, de la plus récente à la plus ancienne. */
    public static versions(courseId: number): CancelablePromise<ApiData<VersionCours[]>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/courses/{courseId}/versions',
            path: { courseId },
        });
    }

    /** Le cours tel qu'il était à cette version, dans l'ancien format de l'éditeur. */
    public static version(courseId: number, numero: number): CancelablePromise<ApiData<CourseResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/courses/{courseId}/versions/{numero}',
            path: { courseId, numero },
        });
    }

    /** Ce qui a changé de la version « de » à la version « vers ». Sans « vers » : jusqu'au brouillon. */
    public static comparer(courseId: number, de: number, vers?: number): CancelablePromise<ApiData<Changement[]>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/courses/{courseId}/versions/compare',
            path: { courseId },
            query: { from: de, ...(vers !== undefined ? { to: vers } : {}) },
        });
    }

    /** Remet cette version dans le brouillon. Ce que lisent les étudiants ne change pas. */
    public static restaurerVersion(courseId: number, numero: number): CancelablePromise<ApiData<unknown>> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/courses/{courseId}/versions/{numero}/restore',
            path: { courseId, numero },
        });
    }

    /** États enregistrés d'un élément, du plus récent au plus ancien ; le premier est l'état actuel. */
    public static revisions(courseId: number, elementId: string): CancelablePromise<ApiData<Revision[]>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/courses/{courseId}/elements/{elementId}/revisions',
            path: { courseId, elementId },
        });
    }

    /** Un état d'un élément, avec son texte. */
    public static revision(courseId: number, elementId: string, version: number): CancelablePromise<ApiData<Revision>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/courses/{courseId}/elements/{elementId}/revisions/{version}',
            path: { courseId, elementId, version },
        });
    }

    /** Remet ce texte dans l'élément, sans toucher à ce qu'il contient. */
    public static restaurerRevision(courseId: number, elementId: string, version: number)
        : CancelablePromise<ApiData<unknown>> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/courses/{courseId}/elements/{elementId}/revisions/{version}/restore',
            path: { courseId, elementId, version },
        });
    }
}
