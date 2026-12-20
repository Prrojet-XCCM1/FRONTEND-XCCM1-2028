import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';
import type { ProjectPerson, ProjectRole } from './ProjetsService';

/** Une branche d'un projet : une version de travail de tous ses cours. Seul son auteur y écrit. */
export interface Branch {
    id: number;
    projectId: number;
    name: string;
    owner: ProjectPerson;
    /** Vrai si c'est une branche de la personne connectée. */
    mine: boolean;
    /** Éléments changés ou créés dans la branche. */
    changes: number;
    /** Numéro de la demande de fusion ouverte de la branche, s'il y en a une. */
    openMergeRequest?: number | null;
    createdAt?: string;
    updatedAt?: string;
}

/** Ce que l'éditeur d'un cours propose : la version officielle et les branches du projet du cours. */
export interface CourseBranches {
    /** Absent si le cours n'est dans aucun projet : il n'a alors pas de branches. */
    projectId?: number | null;
    projectTitle?: string | null;
    myRole?: ProjectRole | null;
    /** Vrai si la personne écrit dans la version officielle. */
    canEditOfficial: boolean;
    canCreateBranch: boolean;
    branches: Branch[];
}

/**
 * Les branches des projets. Le contenu d'un cours dans une branche passe par CourseTreeService, avec le numéro de la
 * branche. Ces routes n'existent que si le serveur garde les cours dans Couchbase : sinon elles répondent 501.
 */
export class BranchesService {
    public static forCourse(courseId: number): CancelablePromise<ApiData<CourseBranches>> {
        return __request(OpenAPI, { method: 'GET', url: '/courses/{courseId}/branches', path: { courseId } });
    }

    public static list(projectId: number): CancelablePromise<ApiData<Branch[]>> {
        return __request(OpenAPI, { method: 'GET', url: '/projects/{id}/branches', path: { id: projectId } });
    }

    public static create(projectId: number, name: string): CancelablePromise<ApiData<Branch>> {
        return __request(OpenAPI, {
            method: 'POST', url: '/projects/{id}/branches', path: { id: projectId },
            body: { name }, mediaType: 'application/json',
        });
    }

    public static rename(projectId: number, branchId: number, name: string): CancelablePromise<ApiData<Branch>> {
        return __request(OpenAPI, {
            method: 'PUT', url: '/projects/{id}/branches/{branchId}', path: { id: projectId, branchId },
            body: { name }, mediaType: 'application/json',
        });
    }

    public static remove(projectId: number, branchId: number): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, {
            method: 'DELETE', url: '/projects/{id}/branches/{branchId}', path: { id: projectId, branchId },
        });
    }
}
