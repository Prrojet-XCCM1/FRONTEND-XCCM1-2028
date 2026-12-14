import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

/** Réponse de l'API, et page d'une liste (la première est la page 0). */
export type ApiData<T> = { success?: boolean; message?: string; data?: T };
export type ApiPage<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number };

export type ForumAuthor = { id: string; fullName: string; photoUrl?: string | null; role: 'student' | 'teacher' | 'admin' };

export type ForumTopic = {
    id: number;
    classId: number;
    title: string;
    /** Absent si le compte a été supprimé. */
    author?: ForumAuthor;
    courseId?: number;
    /** Absent si le cours n'est plus dans la classe. */
    courseTitle?: string;
    elementId?: string;
    elementTitle?: string;
    resolved: boolean;
    pinned: boolean;
    /** Avec le premier message, qui contient la question. */
    messageCount: number;
    firstMessageId: number;
    lastMessageAt: string;
};

export type ForumMessage = {
    id: number;
    topicId: number;
    author?: ForumAuthor;
    content: string;
    createdAt: string;
    editedAt?: string;
};

export type Forum = {
    classId: number;
    className: string;
    moderator: boolean;
    /** Classe archivée. */
    readOnly: boolean;
    courses: { id: number; title: string }[];
    topics: ApiPage<ForumTopic>;
};

export type ForumTopicDetail = {
    className: string;
    moderator: boolean;
    readOnly: boolean;
    topic: ForumTopic;
    messages: ApiPage<ForumMessage>;
};

export type NewTopic = { title: string; content: string; courseId?: number; elementId?: string };

/** Forum d'une classe : réservé à son enseignant et aux étudiants acceptés. */
export class ForumService {
    public static getForum(classId: number, page = 0): CancelablePromise<ApiData<Forum>> {
        return __request(OpenAPI, {
            method: 'GET', url: '/api/classes/{classId}/forum', path: { classId }, query: { page },
        });
    }

    public static createTopic(classId: number, topic: NewTopic): CancelablePromise<ApiData<ForumTopic>> {
        return __request(OpenAPI, {
            method: 'POST', url: '/api/classes/{classId}/forum', path: { classId }, body: topic,
            mediaType: 'application/json',
        });
    }

    public static getTopic(topicId: number, page = 0): CancelablePromise<ApiData<ForumTopicDetail>> {
        return __request(OpenAPI, {
            method: 'GET', url: '/api/forum/topics/{topicId}', path: { topicId }, query: { page },
        });
    }

    public static updateTopic(
        topicId: number,
        changes: { resolved?: boolean; pinned?: boolean },
    ): CancelablePromise<ApiData<ForumTopic>> {
        return __request(OpenAPI, {
            method: 'PATCH', url: '/api/forum/topics/{topicId}', path: { topicId }, body: changes,
            mediaType: 'application/json',
        });
    }

    public static deleteTopic(topicId: number): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, { method: 'DELETE', url: '/api/forum/topics/{topicId}', path: { topicId } });
    }

    public static reply(topicId: number, content: string): CancelablePromise<ApiData<ForumMessage>> {
        return __request(OpenAPI, {
            method: 'POST', url: '/api/forum/topics/{topicId}/messages', path: { topicId }, body: { content },
            mediaType: 'application/json',
        });
    }

    public static updateMessage(messageId: number, content: string): CancelablePromise<ApiData<ForumMessage>> {
        return __request(OpenAPI, {
            method: 'PUT', url: '/api/forum/messages/{messageId}', path: { messageId }, body: { content },
            mediaType: 'application/json',
        });
    }

    public static deleteMessage(messageId: number): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, { method: 'DELETE', url: '/api/forum/messages/{messageId}', path: { messageId } });
    }
}
