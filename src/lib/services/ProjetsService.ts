import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';

export type ProjectRole = 'OWNER' | 'MAINTAINER' | 'CONTRIBUTOR';
export type MemberRole = 'MAINTAINER' | 'CONTRIBUTOR';
export type MemberStatus = 'ACTIVE' | 'INVITED';

export interface ProjectPerson {
    id: string;
    name?: string | null;
    email?: string | null;
    photoUrl?: string | null;
}

export interface ProjectMember extends ProjectPerson {
    role: MemberRole;
    status: MemberStatus;
}

export interface ProjectCourse {
    id: number;
    title: string;
    status?: string;
}

/** Un projet, vu par l'un de ses participants. */
export interface Project {
    id: number;
    title: string;
    description?: string | null;
    owner: ProjectPerson;
    /** Le rôle de la personne connectée. */
    myRole: ProjectRole;
    /** INVITED tant qu'elle n'a pas répondu à l'invitation. */
    myStatus: MemberStatus;
    members: ProjectMember[];
    courses: ProjectCourse[];
    targetClassId?: number | null;
    targetClassName?: string | null;
    createdAt?: string;
}

export interface ProjectRequest {
    title: string;
    description?: string;
    targetClassId?: number | null;
    /** À la création seulement. */
    courseIds?: number[];
}

/**
 * Les projets : des cours écrits à plusieurs. Le propriétaire et les mainteneurs écrivent dans la version officielle,
 * les contributeurs dans leurs branches. Ces routes n'existent que si le serveur garde les cours dans Couchbase :
 * sinon elles répondent 501.
 */
export class ProjetsService {
    public static mine(): CancelablePromise<ApiData<Project[]>> {
        return __request(OpenAPI, { method: 'GET', url: '/projects' });
    }

    public static get(id: number): CancelablePromise<ApiData<Project>> {
        return __request(OpenAPI, { method: 'GET', url: '/projects/{id}', path: { id } });
    }

    public static create(body: ProjectRequest): CancelablePromise<ApiData<Project>> {
        return __request(OpenAPI, { method: 'POST', url: '/projects', body, mediaType: 'application/json' });
    }

    public static update(id: number, body: ProjectRequest): CancelablePromise<ApiData<Project>> {
        return __request(OpenAPI, { method: 'PUT', url: '/projects/{id}', path: { id }, body, mediaType: 'application/json' });
    }

    public static remove(id: number): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, { method: 'DELETE', url: '/projects/{id}', path: { id } });
    }

    public static addCourse(id: number, courseId: number): CancelablePromise<ApiData<Project>> {
        return __request(OpenAPI, { method: 'POST', url: '/projects/{id}/courses/{courseId}', path: { id, courseId } });
    }

    public static removeCourse(id: number, courseId: number): CancelablePromise<ApiData<Project>> {
        return __request(OpenAPI, { method: 'DELETE', url: '/projects/{id}/courses/{courseId}', path: { id, courseId } });
    }

    public static invite(id: number, email: string, role: MemberRole): CancelablePromise<ApiData<Project>> {
        return __request(OpenAPI, {
            method: 'POST', url: '/projects/{id}/members', path: { id }, body: { email, role }, mediaType: 'application/json',
        });
    }

    /** Refuser retire la personne du projet : la réponse n'a alors pas de projet. */
    public static answer(id: number, accept: boolean): CancelablePromise<ApiData<Project | null>> {
        return __request(OpenAPI, { method: 'POST', url: '/projects/{id}/invitation', path: { id }, query: { accept } });
    }

    public static changeRole(id: number, userId: string, role: MemberRole): CancelablePromise<ApiData<Project>> {
        return __request(OpenAPI, {
            method: 'PUT', url: '/projects/{id}/members/{userId}', path: { id, userId }, body: { role },
            mediaType: 'application/json',
        });
    }

    /** Le propriétaire retire un membre ; un membre se retire lui-même pour quitter le projet. */
    public static removeMember(id: number, userId: string): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, { method: 'DELETE', url: '/projects/{id}/members/{userId}', path: { id, userId } });
    }
}
