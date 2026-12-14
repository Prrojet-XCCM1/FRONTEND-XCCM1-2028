'use client';

import { useTranslations } from 'next-intl';
import NotificationsList from '@/components/notifications/NotificationsList';

export default function StudentNotifications() {
    const t = useTranslations('notifications');
    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-purple-700 dark:text-purple-400 mb-2">{t('title')}</h1>
                <p className="text-gray-500 dark:text-gray-400">{t('subtitle')}</p>
            </div>
            <NotificationsList />
        </div>
    );
}
