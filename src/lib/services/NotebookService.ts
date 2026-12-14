import { getAuthToken } from '@/utils/authHelpers';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';

export type Notebook = { id: string; title: string; sourceCount: number; createdAt: string; updatedAt: string };

export type NotebookSource = {
    id: string;
    type: 'FILE' | 'COURSE';
    name: string;
    courseId?: number;
    /** En octets, pour un fichier. */
    size?: number;
    /** PROCESSING : en cours de lecture. UNAVAILABLE : le cours n'est plus publié. */
    status: 'PROCESSING' | 'READY' | 'ERROR' | 'UNAVAILABLE';
    error?: string;
    addedAt: string;
};

/** Extrait cité « [2] » dans une réponse. Sa source peut avoir été retirée du notebook. */
export type Citation = { number: number; sourceId: string; title?: string; page?: number };

export type NotebookMessage = {
    id: string;
    role: 'USER' | 'ASSISTANT';
    content: string;
    citations: Citation[];
    createdAt: string;
};

export type ActivityType = 'MINDMAP' | 'FLASHCARDS' | 'REPORT';

export type NotebookActivity = {
    id: string;
    type: ActivityType;
    /** Noms des sources utilisées. */
    title: string;
    createdAt: string;
    /** MINDMAP */
    nodes?: { id: string; label: string }[];
    edges?: { source: string; target: string }[];
    /** FLASHCARDS */
    cards?: { front: string; back: string }[];
    /** REPORT, en Markdown */
    text?: string;
};

export type NotebookDetail = {
    notebook: Notebook;
    sources: NotebookSource[];
    messages: NotebookMessage[];
    activities: NotebookActivity[];
};

const URL_BASE = '/api/v1/notebooks';

/** Notebooks de la personne connectée : ceux des autres répondent 404. */
export class NotebookService {
    /** Formats lus par le serveur, et taille maximale d'un fichier. */
    public static readonly FORMATS = '.pdf,.docx,.pptx,.txt,.md';
    public static readonly MAX_MEGABYTES = 20;

    public static list(): CancelablePromise<ApiData<Notebook[]>> {
        return __request(OpenAPI, { method: 'GET', url: URL_BASE });
    }

    public static create(title: string): CancelablePromise<ApiData<Notebook>> {
        return __request(OpenAPI, { method: 'POST', url: URL_BASE, body: { title }, mediaType: 'application/json' });
    }

    public static get(id: string): CancelablePromise<ApiData<NotebookDetail>> {
        return __request(OpenAPI, { method: 'GET', url: URL_BASE + '/{id}', path: { id } });
    }

    public static rename(id: string, title: string): CancelablePromise<ApiData<Notebook>> {
        return __request(OpenAPI, {
            method: 'PUT', url: URL_BASE + '/{id}', path: { id }, body: { title }, mediaType: 'application/json',
        });
    }

    public static remove(id: string): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, { method: 'DELETE', url: URL_BASE + '/{id}', path: { id } });
    }

    /** À relire tant qu'une source est PROCESSING. */
    public static getSources(id: string): CancelablePromise<ApiData<NotebookSource[]>> {
        return __request(OpenAPI, { method: 'GET', url: URL_BASE + '/{id}/sources', path: { id } });
    }

    public static addFile(id: string, file: File): CancelablePromise<ApiData<NotebookSource>> {
        return __request(OpenAPI, {
            method: 'POST', url: URL_BASE + '/{id}/sources/files', path: { id }, formData: { file },
            mediaType: 'multipart/form-data',
        });
    }

    public static addCourse(id: string, courseId: number): CancelablePromise<ApiData<NotebookSource>> {
        return __request(OpenAPI, {
            method: 'POST', url: URL_BASE + '/{id}/sources/courses', path: { id }, body: { courseId },
            mediaType: 'application/json',
        });
    }

    public static retrySource(id: string, sourceId: string): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, {
            method: 'POST', url: URL_BASE + '/{id}/sources/{sourceId}/retry', path: { id, sourceId },
        });
    }

    public static removeSource(id: string, sourceId: string): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, {
            method: 'DELETE', url: URL_BASE + '/{id}/sources/{sourceId}', path: { id, sourceId },
        });
    }

    /** Le fichier déposé. Une adresse ordinaire ne suffit pas : le serveur demande le jeton. */
    public static async getFile(id: string, sourceId: string): Promise<Blob> {
        const response = await fetch(`${OpenAPI.BASE}${URL_BASE}/${id}/sources/${sourceId}/file`, {
            headers: { Authorization: `Bearer ${getAuthToken()}` },
        });
        if (!response.ok) throw new Error();
        return response.blob();
    }

    /** @returns la question et sa réponse, enregistrées */
    public static ask(id: string, content: string, sourceIds: string[]): CancelablePromise<ApiData<NotebookMessage[]>> {
        return __request(OpenAPI, {
            method: 'POST', url: URL_BASE + '/{id}/messages', path: { id }, body: { content, sourceIds },
            mediaType: 'application/json',
        });
    }

    public static clearMessages(id: string): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, { method: 'DELETE', url: URL_BASE + '/{id}/messages', path: { id } });
    }

    public static createActivity(
        id: string, type: ActivityType, sourceIds: string[],
    ): CancelablePromise<ApiData<NotebookActivity>> {
        return __request(OpenAPI, {
            method: 'POST', url: URL_BASE + '/{id}/activities', path: { id }, body: { type, sourceIds },
            mediaType: 'application/json',
        });
    }

    public static removeActivity(id: string, activityId: string): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, {
            method: 'DELETE', url: URL_BASE + '/{id}/activities/{activityId}', path: { id, activityId },
        });
    }
}
