'use client';

import { useCallback, useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Archive, ArrowLeft, BookOpen, CheckCircle2, MessageCircle, Pin, Plus } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/contexts/NotificationsContext';
import Pages from '@/components/ui/Pages';
import { Forum, ForumService } from '@/lib/services/ForumService';
import { getApiErrorMessage } from '@/utils/apiError';
import { Nom, Photo } from './Auteur';
import ErreurForum from './ErreurForum';
import NouveauSujet from './NouveauSujet';

export default function ForumView({ classId }: { classId: number }) {
    const t = useTranslations('forum');
    const format = useFormatter();
    const { user } = useAuth();
    const { latest } = useNotifications();
    const [forum, setForum] = useState<Forum | null>(null);
    const [erreur, setErreur] = useState<string | null>(null);
    const [page, setPage] = useState(0);
    const [ecrit, setEcrit] = useState(false);

    const charger = useCallback(() => {
        ForumService.getForum(classId, page).then(r => {
            setForum(r.data ?? null);
            setErreur(null);
        }).catch(error => setErreur(getApiErrorMessage(error, t('loadError'))));
    }, [classId, page, t]);

    useEffect(charger, [charger, latest]);

    if (erreur) return <ErreurForum message={erreur} onRetry={charger} />;
    if (!forum) return null;

    return (
        <div className="max-w-5xl mx-auto space-y-6">
            <Link
                href={user?.role === 'student' ? '/etudashboard/classes' : '/profdashboard?tab=classes'}
                className="inline-flex items-center gap-1 text-purple-600 dark:text-purple-400 font-medium hover:underline"
            >
                <ArrowLeft size={18} /> {t('backToClasses')}
            </Link>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-purple-700 dark:text-purple-400">{t('title')}</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">{forum.className}</p>
                </div>
                {!forum.readOnly && !ecrit && (
                    <button
                        type="button"
                        onClick={() => setEcrit(true)}
                        className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-purple-600 text-white font-semibold hover:bg-purple-700 transition"
                    >
                        <Plus size={20} /> {t('newTopic')}
                    </button>
                )}
            </div>

            {forum.readOnly && (
                <p className="flex items-center gap-2 p-4 rounded-xl bg-gray-100 dark:bg-gray-700/50 text-gray-600 dark:text-gray-300 text-sm">
                    <Archive size={18} /> {t('readOnly')}
                </p>
            )}
            {ecrit && <NouveauSujet classId={classId} courses={forum.courses} onCancel={() => setEcrit(false)} />}

            {forum.topics.content.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-purple-200 dark:border-gray-700">
                    <MessageCircle className="h-12 w-12 text-purple-300 dark:text-purple-700 mx-auto mb-4" />
                    <p className="text-gray-500 dark:text-gray-400">{t('empty')}</p>
                </div>
            ) : (
                <ul className="space-y-3">
                    {forum.topics.content.map(s => (
                        <li key={s.id}>
                            <Link
                                href={`/forum/topics/${s.id}`}
                                className="flex items-start gap-4 p-4 bg-white dark:bg-gray-800 rounded-xl border border-purple-100 dark:border-gray-700 hover:border-purple-400 dark:hover:border-purple-500 transition-colors"
                            >
                                <Photo author={s.author} />
                                <span className="flex-1 min-w-0">
                                    <span className="flex items-center flex-wrap gap-2">
                                        {s.pinned && <Pin size={16} className="text-amber-500 shrink-0" aria-label={t('pinned')} />}
                                        <span className="font-semibold text-gray-900 dark:text-white break-words min-w-0">{s.title}</span>
                                        {s.resolved && (
                                            <span className="flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400">
                                                <CheckCircle2 size={12} /> {t('resolved')}
                                            </span>
                                        )}
                                    </span>
                                    <span className="block text-sm text-gray-500 dark:text-gray-400 mt-1"><Nom author={s.author} /></span>
                                    {s.courseTitle && (
                                        <span className="flex items-center gap-1 text-xs text-purple-600 dark:text-purple-400 mt-1">
                                            <BookOpen size={12} /> {s.courseTitle}
                                        </span>
                                    )}
                                </span>
                                <span className="text-right text-xs text-gray-500 dark:text-gray-400 shrink-0">
                                    <span className="block font-medium">{t('replies', { count: s.messageCount - 1 })}</span>
                                    {format.dateTime(new Date(s.lastMessageAt), { dateStyle: 'medium', timeStyle: 'short' })}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            <Pages page={page} total={forum.topics.totalPages} onChange={setPage} />
        </div>
    );
}
