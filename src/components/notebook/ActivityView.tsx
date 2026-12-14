'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { MindMapGraph } from '@/components/studio/MindMapGraph';
import { NotebookActivity } from '@/lib/services/NotebookService';
import Markdown from './Markdown';
import { ACTIVITES } from './StudioPanel';

/** Le recto, puis le verso quand on clique. */
function Carte({ front, back }: { front: string; back: string }) {
    const t = useTranslations('notebook');
    const [retournee, setRetournee] = useState(false);
    return (
        <button
            type="button"
            onClick={() => setRetournee(r => !r)}
            aria-live="polite"
            className={`min-h-36 p-5 rounded-2xl border text-center flex flex-col items-center justify-center gap-2 transition-colors ${retournee
                ? 'bg-purple-600 border-purple-600 text-white'
                : 'bg-white dark:bg-gray-800 border-purple-200 dark:border-gray-700 text-gray-800 dark:text-gray-100 hover:border-purple-500'}`}
        >
            <span className="text-[10px] uppercase tracking-wider opacity-60">{t(retournee ? 'cardBack' : 'cardFront')}</span>
            <Markdown>{retournee ? back : front}</Markdown>
        </button>
    );
}

export default function ActivityView({ activity, onFermer }: { activity: NotebookActivity; onFermer: () => void }) {
    const t = useTranslations('notebook');
    return (
        <div className="flex-1 overflow-y-auto p-4 sm:p-8">
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">{t(`tools.${ACTIVITES[activity.type].cle}`)}</h2>
                        <p className="text-sm text-gray-500 dark:text-gray-400 break-words">{activity.title}</p>
                    </div>
                    <button type="button" onClick={onFermer} aria-label={t('closeActivity')} className="p-2 rounded-full bg-purple-50 dark:bg-purple-900/20 text-purple-500 hover:text-purple-700">
                        <X size={18} />
                    </button>
                </div>
                {activity.type === 'MINDMAP' && <MindMapGraph nodes={activity.nodes ?? []} edges={activity.edges ?? []} />}
                {activity.type === 'FLASHCARDS' && (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {activity.cards?.map((c, i) => <Carte key={i} {...c} />)}
                    </div>
                )}
                {activity.type === 'REPORT' && (
                    <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-purple-100 dark:border-gray-700 text-gray-800 dark:text-gray-100">
                        <Markdown>{activity.text ?? ''}</Markdown>
                    </div>
                )}
            </div>
        </div>
    );
}
