import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';
import type { ProjectPerson } from './ProjetsService';

/** Un enfant d'un élément, dans une demande de fusion. */
export interface MergeChild {
    key: string;
    title?: string | null;
    type?: string | null;
    /** Pour un enfant déplacé : titre de son autre parent. */
    elsewhere?: string | null;
}

/** Un élément tel qu'il est dans une version : avant la branche, dans la branche, ou dans la version officielle. */
export interface MergeVersion {
    title?: string | null;
    introduction?: string | null;
    /** Blocs de l'éditeur, comme dans l'arbre du cours. */
    content?: Record<string, unknown>[] | null;
    exerciseType?: string | null;
    maxScore?: number | null;
    children?: MergeChild[] | null;
}

/**
 * NEW : créé dans la branche, avec ce qu'il contient. MODIFIED : changé dans la branche. CONFLICT : changé aussi dans
 * la version officielle depuis la copie. GONE : plus dans la version officielle, il ne peut que se refuser.
 */
export type MergeChangeKind = 'NEW' | 'MODIFIED' | 'CONFLICT' | 'GONE';

/** Un changement d'une branche. Il s'accepte ou se refuse seul. */
export interface MergeChange {
    courseId: number;
    courseTitle?: string | null;
    /** Clé de l'élément ; pour la liste des parties d'un cours, celle du cours (« cours::12 »). */
    key: string;
    kind: MergeChangeKind;
    /** PARTIE, CHAPITRE, SECTION, PARAGRAPHE, NOTION, EXERCICE, ou COURSE pour la liste des parties. */
    type: string;
    title?: string | null;
    /** Titre du parent dans la branche ; absent au premier niveau. */
    place?: string | null;
    base?: MergeVersion | null;
    branch?: MergeVersion | null;
    official?: MergeVersion | null;
    textChanged: boolean;
    added: MergeChild[];
    removed: MergeChild[];
    reordered: boolean;
    /** Pour un élément créé : nombre d'éléments créés, lui compris. */
    newElements: number;
    fingerprint: string;
    decision?: { choice: 'ACCEPTED' | 'REJECTED'; by?: ProjectPerson | null; at?: string | null } | null;
}

export interface MergeRequest {
    id: number;
    projectId: number;
    branchId: number;
    branchName?: string | null;
    author: ProjectPerson;
    title: string;
    message?: string | null;
    status: 'OPEN' | 'CLOSED';
    createdAt?: string;
    updatedAt?: string;
    closedAt?: string | null;
    closedBy?: ProjectPerson | null;
    accepted: number;
    rejected: number;
    /** Changements à examiner ; absent dans une liste. */
    pending?: number | null;
    canReview: boolean;
    canClose: boolean;
    /** Absents dans une liste, et pour une demande close. */
    changes?: MergeChange[] | null;
}

/**
 * Les demandes de fusion d'un projet : l'auteur d'une branche demande que ses changements entrent dans la version
 * officielle ; le propriétaire ou un mainteneur les accepte ou les refuse un par un. Mode couchbase seulement (sinon 501).
 */
export class MergeRequestsService {
    public static list(projectId: number): CancelablePromise<ApiData<MergeRequest[]>> {
        return __request(OpenAPI, { method: 'GET', url: '/projects/{id}/merge-requests', path: { id: projectId } });
    }

    public static get(projectId: number, requestId: number): CancelablePromise<ApiData<MergeRequest>> {
        return __request(OpenAPI, {
            method: 'GET', url: '/projects/{id}/merge-requests/{requestId}', path: { id: projectId, requestId },
        });
    }

    public static open(projectId: number, branchId: number, title?: string, message?: string): CancelablePromise<ApiData<MergeRequest>> {
        return __request(OpenAPI, {
            method: 'POST', url: '/projects/{id}/branches/{branchId}/merge-requests', path: { id: projectId, branchId },
            body: { title: title || null, message: message || null }, mediaType: 'application/json',
        });
    }

    public static accept(projectId: number, requestId: number, courseId: number, key: string): CancelablePromise<ApiData<MergeRequest>> {
        return __request(OpenAPI, {
            method: 'POST', url: '/projects/{id}/merge-requests/{requestId}/accept', path: { id: projectId, requestId },
            body: { courseId, key }, mediaType: 'application/json',
        });
    }

    public static reject(projectId: number, requestId: number, courseId: number, key: string): CancelablePromise<ApiData<MergeRequest>> {
        return __request(OpenAPI, {
            method: 'POST', url: '/projects/{id}/merge-requests/{requestId}/reject', path: { id: projectId, requestId },
            body: { courseId, key }, mediaType: 'application/json',
        });
    }

    public static close(projectId: number, requestId: number): CancelablePromise<ApiData<MergeRequest>> {
        return __request(OpenAPI, {
            method: 'POST', url: '/projects/{id}/merge-requests/{requestId}/close', path: { id: projectId, requestId },
        });
    }
}
