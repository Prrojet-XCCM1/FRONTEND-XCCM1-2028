'use client';

import { useCallback, useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Archive, ArrowLeft, BookOpen, CheckCircle2, Pencil, Pin, Trash2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/contexts/NotificationsContext';
import ConfirmModal from '@/components/ui/ConfirmModal';
import Pages from '@/components/ui/Pages';
import { ForumMessage, ForumService, ForumTopicDetail } from '@/lib/services/ForumService';
import { NotificationService } from '@/lib/services/NotificationService';
import { getApiErrorMessage } from '@/utils/apiError';
import { Nom, Photo } from './Auteur';
import ErreurForum from './ErreurForum';

const CHAMP = 'w-full rounded-lg border border-purple-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-400';
const PRINCIPAL = 'px-5 py-2 rounded-lg bg-purple-600 text-white font-semibold hover:bg-purple-700 disabled:opacity-50';
const ICONE = 'p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700';

export default function TopicView({ topicId }: { topicId: number }) {
    const t = useTranslations('forum');
    const tc = useTranslations('common');
    const format = useFormatter();
    const router = useRouter();
    const { user } = useAuth();
    const { latest, refresh } = useNotifications();
    const [detail, setDetail] = useState<ForumTopicDetail | null>(null);
    const [erreur, setErreur] = useState<string | null>(null);
    const [page, setPage] = useState(0);
    const [reponse, setReponse] = useState('');
    const [envoi, setEnvoi] = useState(false);
    const [modifie, setModifie] = useState<{ id: number; texte: string } | null>(null);
    /** Message à supprimer. Le premier : tout le sujet. */
    const [aSupprimer, setASupprimer] = useState<number | null>(null);

    const charger = useCallback(() => ForumService.getTopic(topicId, page).then(r => {
        setDetail(r.data ?? null);
        setErreur(null);
    }).catch(error => setErreur(getApiErrorMessage(error, t('loadError')))), [topicId, page, t]);

    useEffect(() => { charger(); }, [charger]);

    // Le sujet est ouvert : ses notifications sont lues, y compris celle qui arrive maintenant
    useEffect(() => {
        if (latest && (latest.targetType !== 'TOPIC' || latest.targetId !== topicId)) return;
        if (latest) charger();
        NotificationService.markAllRead(topicId).then(refresh).catch(() => { /* elles resteront non lues */ });
    }, [topicId, latest, charger, refresh]);

    if (erreur) return <ErreurForum message={erreur} onRetry={charger} />;
    if (!detail) return null;

    const { topic, messages, moderator, readOnly } = detail;
    const estAuteur = (m: { author?: { id: string } }) => !!user && m.author?.id === user.id;
    const peutSupprimer = (m: ForumMessage) => m.id === topic.firstMessageId
        ? moderator || (estAuteur(topic) && topic.messageCount === 1)
        : moderator || estAuteur(m);

    /** Fait une action, et montre le refus du serveur s'il y en a un. */
    const agir = async (action: () => Promise<unknown>) => {
        try {
            await action();
            return true;
        } catch (error) {
            toast.error(getApiErrorMessage(error, t('sendError')));
            return false;
        }
    };

    const repondre = async (e: React.FormEvent) => {
        e.preventDefault();
        setEnvoi(true);
        if (await agir(() => ForumService.reply(topicId, reponse))) {
            setReponse('');
            const derniere = Math.ceil((topic.messageCount + 1) / messages.size) - 1;
            if (derniere !== page) setPage(derniere);
            else await charger();
        }
        setEnvoi(false);
    };

    const modifier = async () => {
        if (modifie && await agir(() => ForumService.updateMessage(modifie.id, modifie.texte))) {
            setModifie(null);
            await charger();
        }
    };

    const supprimer = async () => {
        const id = aSupprimer!;
        setASupprimer(null);
        if (id === topic.firstMessageId) {
            if (await agir(() => ForumService.deleteTopic(topicId))) router.push(`/forum/classes/${topic.classId}`);
        } else if (await agir(() => ForumService.deleteMessage(id))) {
            if (messages.content.length === 1 && page > 0) setPage(page - 1);
            else await charger();
        }
    };

    const marquer = async (changement: { resolved?: boolean; pinned?: boolean }) => {
        if (await agir(() => ForumService.updateTopic(topicId, changement))) await charger();
    };

    const bascule = (actif: boolean, couleur: string) => `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${actif
        ? couleur
        : 'border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'}`;

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <ConfirmModal
                isOpen={aSupprimer !== null}
                onClose={() => setASupprimer(null)}
                onConfirm={supprimer}
                title={t(aSupprimer === topic.firstMessageId ? 'deleteTopic' : 'deleteMessage')}
                message={t(aSupprimer === topic.firstMessageId ? 'deleteTopicConfirm' : 'deleteMessageConfirm')}
                confirmText={t('delete')}
            />
            <Link href={`/forum/classes/${topic.classId}`} className="inline-flex items-center gap-1 text-purple-600 dark:text-purple-400 font-medium hover:underline">
                <ArrowLeft size={18} /> {t('backToForum', { name: detail.className })}
            </Link>

            <div className="space-y-3">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white break-words">{topic.title}</h1>
                {topic.courseTitle && (
                    <Link href={`/courses/${topic.courseId}`} className="inline-flex items-center gap-1.5 text-sm text-purple-600 dark:text-purple-400 hover:underline">
                        <BookOpen size={16} /> {topic.courseTitle}{topic.elementTitle && ` › ${topic.elementTitle}`}
                    </Link>
                )}
                <div className="flex flex-wrap gap-2">
                    {!readOnly && (moderator || estAuteur(topic)) ? (
                        <button type="button" onClick={() => marquer({ resolved: !topic.resolved })} aria-pressed={topic.resolved}
                            className={bascule(topic.resolved, 'border-green-300 bg-green-100 text-green-700 dark:border-green-800 dark:bg-green-900/40 dark:text-green-400')}>
                            <CheckCircle2 size={16} /> {t(topic.resolved ? 'resolved' : 'markResolved')}
                        </button>
                    ) : topic.resolved && (
                        <span className="flex items-center gap-1.5 text-sm font-medium text-green-700 dark:text-green-400">
                            <CheckCircle2 size={16} /> {t('resolved')}
                        </span>
                    )}
                    {!readOnly && moderator && (
                        <button type="button" onClick={() => marquer({ pinned: !topic.pinned })} aria-pressed={topic.pinned}
                            className={bascule(topic.pinned, 'border-amber-300 bg-amber-100 text-amber-700 dark:border-amber-800 dark:bg-amber-900/40 dark:text-amber-400')}>
                            <Pin size={16} /> {t(topic.pinned ? 'pinned' : 'pin')}
                        </button>
                    )}
                </div>
            </div>

            <ul className="space-y-4">
                {messages.content.map(m => (
                    <li key={m.id} className="flex gap-4 p-4 bg-white dark:bg-gray-800 rounded-xl border border-purple-100 dark:border-gray-700">
                        <Photo author={m.author} />
                        <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <Nom author={m.author} />
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                        {format.dateTime(new Date(m.createdAt), { dateStyle: 'medium', timeStyle: 'short' })}
                                        {m.editedAt && ` ${t('edited')}`}
                                    </p>
                                </div>
                                {!readOnly && modifie?.id !== m.id && (
                                    <div className="flex">
                                        {estAuteur(m) && (
                                            <button type="button" className={ICONE} title={t('edit')} aria-label={t('edit')} onClick={() => setModifie({ id: m.id, texte: m.content })}>
                                                <Pencil size={16} />
                                            </button>
                                        )}
                                        {peutSupprimer(m) && (
                                            <button type="button" className={`${ICONE} hover:text-red-500`} title={t('delete')} aria-label={t('delete')} onClick={() => setASupprimer(m.id)}>
                                                <Trash2 size={16} />
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                            {modifie?.id === m.id ? (
                                <div className="mt-3 space-y-3">
                                    <textarea className={CHAMP} rows={4} maxLength={5000} aria-label={t('message')} value={modifie.texte} onChange={e => setModifie({ id: m.id, texte: e.target.value })} autoFocus />
                                    <div className="flex justify-end gap-3">
                                        <button type="button" onClick={() => setModifie(null)} className="px-4 py-2 text-gray-600 dark:text-gray-300">{tc('cancel')}</button>
                                        <button type="button" onClick={modifier} disabled={!modifie.texte.trim()} className={PRINCIPAL}>{t('save')}</button>
                                    </div>
                                </div>
                            ) : (
                                <p className="mt-2 text-gray-800 dark:text-gray-200 whitespace-pre-wrap break-words">{m.content}</p>
                            )}
                        </div>
                    </li>
                ))}
            </ul>
            <Pages page={page} total={messages.totalPages} onChange={setPage} />

            {readOnly ? (
                <p className="flex items-center gap-2 p-4 rounded-xl bg-gray-100 dark:bg-gray-700/50 text-gray-600 dark:text-gray-300 text-sm">
                    <Archive size={18} /> {t('readOnly')}
                </p>
            ) : (
                <form onSubmit={repondre} className="space-y-3">
                    <textarea className={CHAMP} rows={4} maxLength={5000} aria-label={t('yourReply')} placeholder={t('yourReply')} value={reponse} onChange={e => setReponse(e.target.value)} />
                    <div className="flex justify-end">
                        <button type="submit" disabled={envoi || !reponse.trim()} className={PRINCIPAL}>{t('reply')}</button>
                    </div>
                </form>
            )}
        </div>
    );
}
