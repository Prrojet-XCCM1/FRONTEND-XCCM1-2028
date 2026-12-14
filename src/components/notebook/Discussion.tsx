'use client';

import { useEffect, useRef, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { FileText, Loader2, Send, Sparkles, Trash2 } from 'lucide-react';
import { Citation, NotebookMessage } from '@/lib/services/NotebookService';
import Markdown from './Markdown';

interface Props {
    messages: NotebookMessage[];
    /** Sources prêtes et cochées. */
    nombreSources: number;
    /** @returns faux si la question n'a pas eu de réponse : elle reste dans le champ */
    onQuestion: (question: string) => Promise<boolean>;
    onCitation: (citation: Citation) => void;
    onEffacer: () => void;
}

export default function Discussion({ messages, nombreSources, onQuestion, onCitation, onEffacer }: Props) {
    const t = useTranslations('notebook');
    const format = useFormatter();
    const [question, setQuestion] = useState('');
    const [envoyee, setEnvoyee] = useState<string | null>(null);
    const fin = useRef<HTMLDivElement>(null);

    useEffect(() => {
        fin.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, [messages.length, envoyee]);

    const envoyer = async () => {
        const texte = question.trim();
        if (!texte || envoyee !== null || nombreSources === 0) return;
        setEnvoyee(texte);
        setQuestion('');
        if (!await onQuestion(texte)) setQuestion(q => q || texte);
        setEnvoyee(null);
    };

    const bulleQuestion = 'ml-auto max-w-[85%] w-fit px-4 py-3 rounded-2xl rounded-tr-none bg-purple-600 text-white text-sm whitespace-pre-wrap break-words';

    return (
        <>
            <div className="flex-1 overflow-y-auto p-4 sm:p-8">
                <div className="max-w-3xl mx-auto space-y-6">
                    {messages.length === 0 && envoyee === null ? (
                        <div className="py-16 text-center space-y-3">
                            <Sparkles size={40} className="mx-auto text-purple-400" />
                            <h2 className="text-xl font-bold text-gray-800 dark:text-white">{t('getStartedTitle')}</h2>
                            <p className="text-gray-500 dark:text-gray-400 max-w-md mx-auto text-sm">{t('getStartedDesc')}</p>
                        </div>
                    ) : messages.length > 0 && (
                        <button type="button" onClick={onEffacer} className="ml-auto flex items-center gap-1 text-xs text-gray-400 hover:text-red-500">
                            <Trash2 size={13} /> {t('clearChat')}
                        </button>
                    )}
                    {messages.map(m => m.role === 'USER' ? (
                        <p key={m.id} className={bulleQuestion}>{m.content}</p>
                    ) : (
                        <div key={m.id} className="max-w-[95%] w-fit min-w-0 px-4 py-3 rounded-2xl rounded-tl-none bg-white dark:bg-gray-800 border border-purple-100 dark:border-gray-700 text-gray-800 dark:text-gray-100">
                            <Markdown
                                citations={m.citations.map(c => c.number)}
                                onCitation={n => { const c = m.citations.find(x => x.number === n); if (c) onCitation(c); }}
                            >
                                {m.content}
                            </Markdown>
                            {m.citations.length > 0 && (
                                <ul className="mt-3 pt-3 border-t border-purple-100 dark:border-gray-700 space-y-1">
                                    {m.citations.map(c => (
                                        <li key={c.number}>
                                            <button type="button" onClick={() => onCitation(c)} className="flex items-center gap-1.5 text-left text-xs text-purple-600 dark:text-purple-400 hover:underline">
                                                <FileText size={12} className="shrink-0" />
                                                [{c.number}] {c.title ?? t('source')}{c.page ? ` — ${t('page', { page: c.page })}` : ''}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <p className="mt-2 text-[10px] text-gray-400">
                                {format.dateTime(new Date(m.createdAt), { dateStyle: 'medium', timeStyle: 'short' })}
                            </p>
                        </div>
                    ))}
                    {envoyee !== null && (
                        <>
                            <p className={bulleQuestion}>{envoyee}</p>
                            <p className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400" role="status">
                                <Loader2 size={16} className="animate-spin" /> {t('thinking')}
                            </p>
                        </>
                    )}
                    <div ref={fin} />
                </div>
            </div>

            <form onSubmit={e => { e.preventDefault(); envoyer(); }} className="p-4 shrink-0">
                <div className="max-w-3xl mx-auto flex items-end gap-3 bg-white dark:bg-gray-800 rounded-2xl py-2 px-4 shadow-lg border border-gray-200 dark:border-gray-700 focus-within:ring-2 focus-within:ring-purple-500/30">
                    <textarea
                        value={question}
                        onChange={e => setQuestion(e.target.value)}
                        onKeyDown={e => {
                            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                envoyer();
                            }
                        }}
                        maxLength={4000}
                        rows={Math.min(5, question.split('\n').length)}
                        placeholder={t(nombreSources === 0 ? 'noSourceReady' : 'writeMessage')}
                        aria-label={t('writeMessage')}
                        className="flex-1 bg-transparent resize-none outline-none text-sm py-2 text-gray-900 dark:text-white"
                    />
                    <span className="text-[11px] text-gray-400 whitespace-nowrap py-2.5">{t('sourceCount', { count: nombreSources })}</span>
                    <button
                        type="submit"
                        disabled={!question.trim() || envoyee !== null || nombreSources === 0}
                        aria-label={t('send')}
                        className="p-2 text-purple-600 hover:text-purple-700 disabled:text-gray-300 dark:disabled:text-gray-600"
                    >
                        <Send size={18} />
                    </button>
                </div>
            </form>
        </>
    );
}
