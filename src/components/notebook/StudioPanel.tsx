'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { ChevronRight, FileText, Layers, Loader2, Network, Trash2 } from 'lucide-react';
import { ActivityType, NotebookActivity } from '@/lib/services/NotebookService';

export const ACTIVITES: Record<ActivityType, { icone: typeof Network; cle: 'mindmap' | 'flashcards' | 'reports' }> = {
    MINDMAP: { icone: Network, cle: 'mindmap' },
    FLASHCARDS: { icone: Layers, cle: 'flashcards' },
    REPORT: { icone: FileText, cle: 'reports' },
};

interface Props {
    activities: NotebookActivity[];
    /** Type en cours de création. */
    enCours: ActivityType | null;
    possible: boolean;
    onCreer: (type: ActivityType) => void;
    onOuvrir: (activity: NotebookActivity) => void;
    onSupprimer: (activity: NotebookActivity) => void;
    onFermer: () => void;
}

export default function StudioPanel({ activities, enCours, possible, onCreer, onOuvrir, onSupprimer, onFermer }: Props) {
    const t = useTranslations('notebook');
    const format = useFormatter();

    return (
        <>
            <div className="p-4 border-b border-purple-100 dark:border-purple-800/50 flex justify-between items-center bg-purple-50/50 dark:bg-purple-900/10 h-16 shrink-0">
                <h2 className="font-bold text-purple-700 dark:text-purple-300">{t('studio')}</h2>
                <button type="button" onClick={onFermer} aria-label={t('hidePanel')} className="text-purple-400 hover:text-purple-600 p-1">
                    <ChevronRight size={18} />
                </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
                <div className="space-y-2">
                    {(Object.keys(ACTIVITES) as ActivityType[]).map(type => {
                        const { icone: Icone, cle } = ACTIVITES[type];
                        return (
                            <button
                                key={type}
                                type="button"
                                disabled={!possible || enCours !== null}
                                onClick={() => onCreer(type)}
                                className="w-full flex items-center gap-3 p-3 rounded-xl bg-purple-50 dark:bg-purple-900/20 text-sm font-semibold text-gray-800 dark:text-gray-200 hover:bg-purple-100 dark:hover:bg-purple-900/40 disabled:opacity-50 disabled:cursor-not-allowed transition"
                            >
                                {enCours === type ? <Loader2 size={18} className="animate-spin text-purple-600" /> : <Icone size={18} className="text-purple-600" />}
                                {t(`tools.${cle}`)}
                            </button>
                        );
                    })}
                    <p className="text-[11px] text-gray-400">{t(possible ? 'studioHint' : 'noSourceReady')}</p>
                </div>
                <div className="space-y-3">
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t('recentActivities')}</h3>
                    {activities.length === 0 && <p className="text-sm text-gray-400">{t('noActivity')}</p>}
                    <ul className="space-y-2">
                        {activities.map(a => {
                            const { icone: Icone, cle } = ACTIVITES[a.type];
                            return (
                                <li key={a.id} className="group flex items-center gap-2 p-3 rounded-xl border border-purple-100 dark:border-purple-800/50">
                                    <button type="button" onClick={() => onOuvrir(a)} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                                        <Icone size={18} className="text-purple-600 shrink-0" />
                                        <span className="min-w-0">
                                            <span className="block text-sm font-semibold text-gray-800 dark:text-gray-100">{t(`tools.${cle}`)}</span>
                                            <span className="block text-xs text-gray-500 dark:text-gray-400 truncate" title={a.title}>{a.title}</span>
                                            <span className="block text-[10px] text-gray-400">
                                                {format.dateTime(new Date(a.createdAt), { dateStyle: 'medium', timeStyle: 'short' })}
                                            </span>
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onSupprimer(a)}
                                        aria-label={t('removeActivity')}
                                        className="p-1 text-gray-400 hover:text-red-500 lg:opacity-0 group-hover:opacity-100 focus:opacity-100 transition"
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>
        </>
    );
}
