'use client';

import { useCallback, useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Bell, CheckCheck, FolderGit2, GraduationCap, MessageCircle, UserPlus } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useRouter } from '@/i18n/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications, useNotificationText } from '@/contexts/NotificationsContext';
import Pages from '@/components/ui/Pages';
import type { ApiPage } from '@/lib/services/ForumService';
import { AppNotification, NotificationService } from '@/lib/services/NotificationService';
import { getApiErrorMessage } from '@/utils/apiError';

const ICONES = { TOPIC: MessageCircle, CLASS: UserPlus, COURSE: UserPlus, SUBMISSION: GraduationCap, PROJECT: FolderGit2 };

/** Page où se trouve ce dont parle la notification. */
function lien(n: AppNotification, enseignant: boolean): string {
    if (n.type === 'ENROLLMENT_REQUEST') return '/profdashboard?tab=inscriptions';
    if (n.type === 'PROJECT_INVITATION') return '/profdashboard?tab=projets';
    if (n.targetType === 'PROJECT') return `/profdashboard?tab=projets&projet=${n.targetId}`;
    if (n.type === 'COURSE_INVITATION') return enseignant ? '/profdashboard?tab=notifications' : '/etudashboard/cours';
    switch (n.targetType) {
        case 'TOPIC': return `/forum/topics/${n.targetId}`;
        case 'CLASS': return n.type === 'ENROLLMENT_ACCEPTED' ? `/forum/classes/${n.targetId}` : '/etudashboard/classes';
        case 'COURSE': return n.type === 'ENROLLMENT_ACCEPTED' ? `/courses/${n.targetId}` : '/etudashboard/cours';
        case 'SUBMISSION': return `/etudashboard/submissions/${n.targetId}`;
    }
}

export default function NotificationsList() {
    const t = useTranslations('notifications');
    const format = useFormatter();
    const texte = useNotificationText();
    const router = useRouter();
    const { user } = useAuth();
    const { unread, latest, refresh } = useNotifications();
    const [page, setPage] = useState(0);
    const [liste, setListe] = useState<ApiPage<AppNotification> | null>(null);

    const charger = useCallback(() => {
        NotificationService.getNotifications(page).then(r => setListe(r.data ?? null))
            .catch(error => toast.error(getApiErrorMessage(error, t('loadError'))));
    }, [page, t]);

    // latest : une notification vient d'arriver
    useEffect(charger, [charger, latest]);

    const ouvrir = async (n: AppNotification) => {
        router.push(lien(n, user?.role === 'teacher'));
        if (!n.read) {
            await NotificationService.markRead(n.id).catch(() => { /* elle restera non lue */ });
            refresh();
            charger();
        }
    };

    const toutLire = async () => {
        try {
            await NotificationService.markAllRead();
            refresh();
            charger();
        } catch (error) {
            toast.error(getApiErrorMessage(error, t('loadError')));
        }
    };

    if (!liste) return null;

    return (
        <section id="notifications-list" className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-purple-100 dark:border-gray-700 overflow-hidden">
            <div className="p-4 border-b border-purple-100 dark:border-gray-700 flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <Bell className="w-5 h-5 text-purple-500" />
                    {t('listTitle')}
                </h2>
                {unread > 0 && (
                    <button type="button" onClick={toutLire} className="flex items-center gap-1.5 text-sm font-medium text-purple-600 dark:text-purple-400 hover:underline">
                        <CheckCheck size={16} />
                        {t('markAllRead')}
                    </button>
                )}
            </div>
            {liste.content.length === 0 ? (
                <p className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">{t('empty')}</p>
            ) : (
                <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                    {liste.content.map(n => {
                        const Icone = ICONES[n.targetType];
                        return (
                            <li key={n.id}>
                                <button
                                    type="button"
                                    onClick={() => ouvrir(n)}
                                    className={`w-full text-left p-4 flex items-start gap-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors ${n.read ? '' : 'bg-purple-50 dark:bg-purple-900/20'}`}
                                >
                                    <span className="h-10 w-10 rounded-full bg-purple-100 dark:bg-purple-900/50 flex shrink-0 items-center justify-center text-purple-600 dark:text-purple-400">
                                        <Icone size={20} />
                                    </span>
                                    <span className="flex-1 min-w-0">
                                        <span className={`block text-sm text-gray-900 dark:text-white ${n.read ? '' : 'font-semibold'}`}>{texte(n)}</span>
                                        <span className="block text-xs text-gray-500 dark:text-gray-400 mt-1">
                                            {format.dateTime(new Date(n.date), { dateStyle: 'medium', timeStyle: 'short' })}
                                        </span>
                                    </span>
                                    {!n.read && <span className="mt-2 h-2.5 w-2.5 rounded-full bg-purple-600 shrink-0" aria-label={t('unread')} />}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
            {liste.totalPages > 1 && (
                <div className="pb-4">
                    <Pages page={page} total={liste.totalPages} onChange={setPage} />
                </div>
            )}
        </section>
    );
}
