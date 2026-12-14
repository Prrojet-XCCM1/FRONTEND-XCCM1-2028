'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { AlertCircle, BookOpen, ChevronLeft, FileText, Loader2, RotateCw, Trash2, Upload } from 'lucide-react';
import { NotebookService, NotebookSource } from '@/lib/services/NotebookService';

interface Props {
    sources: NotebookSource[];
    /** Sources que l'utilisateur ne veut pas utiliser. */
    exclues: Set<string>;
    onExclure: (exclues: Set<string>) => void;
    onFichiers: (fichiers: File[]) => void;
    onCours: () => void;
    onOuvrir: (source: NotebookSource) => void;
    onRecommencer: (source: NotebookSource) => void;
    onRetirer: (source: NotebookSource) => void;
    onFermer: () => void;
}

export default function SourcesPanel({
    sources, exclues, onExclure, onFichiers, onCours, onOuvrir, onRecommencer, onRetirer, onFermer,
}: Props) {
    const t = useTranslations('notebook');
    const champ = useRef<HTMLInputElement>(null);
    const pretes = sources.filter(s => s.status === 'READY');
    const toutes = pretes.length > 0 && pretes.every(s => !exclues.has(s.id));

    const basculer = (id: string) => {
        const suite = new Set(exclues);
        if (!suite.delete(id)) suite.add(id);
        onExclure(suite);
    };

    return (
        <>
            <div className="p-4 border-b border-purple-100 dark:border-purple-800/50 flex justify-between items-center bg-purple-50/50 dark:bg-purple-900/10 h-16 shrink-0">
                <h2 className="font-bold text-purple-700 dark:text-purple-300">{t('sources')}</h2>
                <button type="button" onClick={onFermer} aria-label={t('hidePanel')} className="text-purple-400 hover:text-purple-600 p-1">
                    <ChevronLeft size={18} />
                </button>
            </div>

            <div className="p-4 flex gap-2 shrink-0">
                <button
                    type="button"
                    onClick={() => champ.current?.click()}
                    className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold hover:bg-purple-700 transition"
                >
                    <Upload size={18} /> {t('addFile')}
                </button>
                <button
                    type="button"
                    onClick={onCours}
                    className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl border border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 text-xs font-bold hover:bg-purple-50 dark:hover:bg-purple-900/30 transition"
                >
                    <BookOpen size={18} /> {t('addCourse')}
                </button>
                <input
                    ref={champ}
                    type="file"
                    multiple
                    accept={NotebookService.FORMATS}
                    className="hidden"
                    onChange={e => {
                        onFichiers(Array.from(e.target.files ?? []));
                        e.target.value = ''; // pour pouvoir redonner le même fichier
                    }}
                />
            </div>
            <div className="px-4 -mt-2 pb-3 space-y-1 text-[11px] text-gray-500 dark:text-gray-400">
                <p>{t('formats', { size: NotebookService.MAX_MEGABYTES })}</p>
                <p>{t('privacy')}</p>
            </div>

            {pretes.length > 1 && (
                <label className="px-4 pb-2 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 cursor-pointer">
                    {t('selectAll')}
                    <input
                        type="checkbox"
                        checked={toutes}
                        onChange={() => onExclure(new Set(toutes ? pretes.map(s => s.id) : []))}
                        className="accent-purple-600"
                    />
                </label>
            )}

            <ul className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
                {sources.map(s => (
                    <li key={s.id} className="group p-2 rounded-xl hover:bg-purple-50/60 dark:hover:bg-gray-800/50">
                        <div className="flex items-center gap-3">
                            <span className="text-purple-500 shrink-0">
                                {s.status === 'PROCESSING' ? <Loader2 size={20} className="animate-spin" />
                                    : s.status !== 'READY' ? <AlertCircle size={20} className="text-red-500" />
                                        : s.type === 'COURSE' ? <BookOpen size={20} /> : <FileText size={20} />}
                            </span>
                            <button
                                type="button"
                                onClick={() => onOuvrir(s)}
                                title={s.name}
                                className="flex-1 min-w-0 truncate text-left text-sm font-medium text-gray-800 dark:text-gray-100 hover:underline"
                            >
                                {s.name}
                            </button>
                            <button
                                type="button"
                                onClick={() => onRetirer(s)}
                                aria-label={t('removeSource', { name: s.name })}
                                className="p-1 text-gray-400 hover:text-red-500 lg:opacity-0 group-hover:opacity-100 focus:opacity-100 transition"
                            >
                                <Trash2 size={15} />
                            </button>
                            {s.status === 'READY' && (
                                <input
                                    type="checkbox"
                                    checked={!exclues.has(s.id)}
                                    onChange={() => basculer(s.id)}
                                    aria-label={t('useSource', { name: s.name })}
                                    className="accent-purple-600 cursor-pointer"
                                />
                            )}
                        </div>
                        {s.status === 'PROCESSING' && <p className="pl-8 text-xs text-gray-500 dark:text-gray-400">{t('reading')}</p>}
                        {s.status === 'UNAVAILABLE' && <p className="pl-8 text-xs text-red-600 dark:text-red-400">{t('unpublished')}</p>}
                        {s.status === 'ERROR' && (
                            <div className="pl-8 text-xs text-red-600 dark:text-red-400">
                                {s.error}{' '}
                                <button type="button" onClick={() => onRecommencer(s)} className="inline-flex items-center gap-1 font-semibold underline">
                                    <RotateCw size={11} /> {t('retry')}
                                </button>
                            </div>
                        )}
                    </li>
                ))}
            </ul>
        </>
    );
}
