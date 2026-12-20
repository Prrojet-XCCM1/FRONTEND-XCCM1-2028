import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData, ApiPage } from './ForumService';

export type AppNotification = {
    id: string;
    type: 'NEW_TOPIC' | 'TOPIC_REPLY' | 'ENROLLMENT_REQUEST' | 'ENROLLMENT_ACCEPTED' | 'ENROLLMENT_REJECTED'
        | 'COURSE_INVITATION' | 'SUBMISSION_GRADED' | 'PROJECT_INVITATION' | 'MERGE_REQUEST' | 'MERGE_REQUEST_CLOSED';
    read: boolean;
    date: string;
    /** Absent si le compte a été supprimé. */
    actorName?: string;
    actorPhotoUrl?: string;
    title: string;
    targetType: 'TOPIC' | 'CLASS' | 'COURSE' | 'SUBMISSION' | 'PROJECT';
    targetId: number;
};

export class NotificationService {
    public static getNotifications(page = 0): CancelablePromise<ApiData<ApiPage<AppNotification>>> {
        return __request(OpenAPI, { method: 'GET', url: '/api/notifications', query: { page } });
    }

    public static countUnread(): CancelablePromise<ApiData<number>> {
        return __request(OpenAPI, { method: 'GET', url: '/api/notifications/unread-count' });
    }

    public static markRead(id: string): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, { method: 'PUT', url: '/api/notifications/{id}/read', path: { id } });
    }

    /** Toutes, ou seulement celles d'un sujet du forum. */
    public static markAllRead(topicId?: number): CancelablePromise<ApiData<void>> {
        return __request(OpenAPI, { method: 'PUT', url: '/api/notifications/read', query: { topicId } });
    }
}
