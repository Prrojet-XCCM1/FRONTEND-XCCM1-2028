'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen, Loader2, X } from 'lucide-react';
import type { EnrichedCourseResponse } from '@/lib';
import { CourseControllerService } from '@/lib/services/CourseControllerService';
import { getApiErrorMessage } from '@/utils/apiError';

interface Props {
    dejaAjoutes: number[];
    onChoisir: (courseId: number) => void;
    onFermer: () => void;
}

/** Cours publiés de la plateforme : ce sont les seuls que l'assistant connaît. */
export default function CoursePicker({ dejaAjoutes, onChoisir, onFermer }: Props) {
    const t = useTranslations('notebook');
    const [cours, setCours] = useState<EnrichedCourseResponse[] | null>(null);
    const [erreur, setErreur] = useState<string | null>(null);
    const [recherche, setRecherche] = useState('');

    useEffect(() => {
        CourseControllerService.getEnrichedCourses().then(r => setCours(r.data ?? []))
            .catch(error => setErreur(getApiErrorMessage(error, t('loadError'))));
    }, [t]);

    const visibles = (cours ?? []).filter(c => !dejaAjoutes.includes(c.id!)
        && `${c.title} ${c.author?.name ?? ''}`.toLowerCase().includes(recherche.trim().toLowerCase()));

    return (
        <div
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4"
            onClick={e => { if (e.target === e.currentTarget) onFermer(); }}
            onKeyDown={e => { if (e.key === 'Escape') onFermer(); }}
        >
            <div role="dialog" aria-modal="true" aria-label={t('selectCourse')} className="bg-white dark:bg-gray-900 w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col max-h-[80vh] overflow-hidden">
                <div className="p-4 border-b border-purple-100 dark:border-purple-800/50 flex items-center gap-3">
                    <input
                        type="search"
                        autoFocus
                        value={recherche}
                        onChange={e => setRecherche(e.target.value)}
                        placeholder={t('searchCourses')}
                        className="flex-1 px-4 py-2 rounded-lg bg-gray-100 dark:bg-gray-800 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <button type="button" onClick={onFermer} aria-label={t('cancel')} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                        <X size={18} />
                    </button>
                </div>
                <div className="p-4 overflow-y-auto">
                    {erreur ? <p className="py-10 text-center text-red-600 dark:text-red-400">{erreur}</p>
                        : cours === null ? <Loader2 size={28} className="animate-spin text-purple-600 mx-auto my-10" />
                            : visibles.length === 0 ? <p className="py-10 text-center text-gray-500">{t('noCourses')}</p>
                                : (
                                    <ul className="grid sm:grid-cols-2 gap-3">
                                        {visibles.map(c => (
                                            <li key={c.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => onChoisir(c.id!)}
                                                    className="w-full flex items-center gap-3 p-3 rounded-xl border border-purple-100 dark:border-purple-800/50 text-left hover:border-purple-500 transition-colors"
                                                >
                                                    <BookOpen size={18} className="text-purple-600 shrink-0" />
                                                    <span className="min-w-0">
                                                        <span className="block truncate text-sm font-semibold text-gray-800 dark:text-gray-100">{c.title}</span>
                                                        <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{c.author?.name}</span>
                                                    </span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                </div>
            </div>
        </div>
    );
}
