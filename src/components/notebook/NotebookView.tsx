'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import ErreurForum from '@/components/forum/ErreurForum';
import { getPathname, Link } from '@/i18n/navigation';
import {
    ActivityType, Citation, NotebookActivity, NotebookDetail, NotebookService, NotebookSource,
} from '@/lib/services/NotebookService';
import { getApiErrorMessage } from '@/utils/apiError';
import ActivityView from './ActivityView';
import CoursePicker from './CoursePicker';
import Discussion from './Discussion';
import SourcesPanel from './SourcesPanel';
import StudioPanel from './StudioPanel';

const RELECTURE_MS = 2500;
const grandEcran = () => typeof window === 'undefined' || window.innerWidth >= 1024;
const PANNEAU = 'absolute inset-y-0 z-30 w-80 max-w-[85vw] lg:relative lg:max-w-none shrink-0 flex flex-col bg-white dark:bg-gray-900 border-purple-100 dark:border-purple-800/50 shadow-xl lg:shadow-none';

export default function NotebookView({ id }: { id: string }) {
    const t = useTranslations('notebook');
    const locale = useLocale();
    const [detail, setDetail] = useState<NotebookDetail | null>(null);
    const [erreur, setErreur] = useState<string | null>(null);
    const [titre, setTitre] = useState('');
    const [exclues, setExclues] = useState<Set<string>>(new Set());
    // Sur un petit écran, les panneaux couvriraient la discussion
    const [gauche, setGauche] = useState(grandEcran);
    const [droite, setDroite] = useState(grandEcran);
    const [choixCours, setChoixCours] = useState(false);
    const [activite, setActivite] = useState<NotebookActivity | null>(null);
    const [creation, setCreation] = useState<ActivityType | null>(null);

    const echec = useCallback((error: unknown) => toast.error(getApiErrorMessage(error, t('actionError'))), [t]);

    const charger = useCallback(() => {
        NotebookService.get(id).then(r => {
            setDetail(r.data!);
            setTitre(r.data!.notebook.title);
            setErreur(null);
        }).catch(error => setErreur(getApiErrorMessage(error, t('loadError'))));
    }, [id, t]);

    useEffect(charger, [charger]);

    const changer = useCallback((champs: Partial<NotebookDetail> | ((d: NotebookDetail) => Partial<NotebookDetail>)) =>
        setDetail(d => d && { ...d, ...(typeof champs === 'function' ? champs(d) : champs) }), []);

    const enLecture = detail?.sources.some(s => s.status === 'PROCESSING') ?? false;
    const relire = useCallback(() => NotebookService.getSources(id).then(r => changer({ sources: r.data! })), [id, changer]);
    useEffect(() => {
        if (!enLecture) return;
        const minuterie = setInterval(() => relire().catch(() => { /* prochain essai dans un instant */ }), RELECTURE_MS);
        return () => clearInterval(minuterie);
    }, [enLecture, relire]);

    if (erreur) return <div className="pt-24 px-4"><ErreurForum message={erreur} onRetry={charger} /></div>;
    if (!detail) return <Loader2 size={32} className="animate-spin text-purple-600 mx-auto mt-40" />;

    const { notebook, sources, messages, activities } = detail;
    const choisies = sources.filter(s => s.status === 'READY' && !exclues.has(s.id)).map(s => s.id);

    const renommer = () => {
        const nouveau = titre.trim();
        if (!nouveau || nouveau === notebook.title) {
            setTitre(notebook.title);
            return;
        }
        NotebookService.rename(id, nouveau).then(r => changer({ notebook: r.data! }))
            .catch(error => { setTitre(notebook.title); echec(error); });
    };

    const ajouterFichiers = async (fichiers: File[]) => {
        for (const fichier of fichiers) {
            if (fichier.size > NotebookService.MAX_MEGABYTES * 1024 * 1024) {
                toast.error(t('tooLarge', { name: fichier.name, size: NotebookService.MAX_MEGABYTES }));
                continue;
            }
            const envoi = toast.loading(t('sending', { name: fichier.name }));
            try {
                const r = await NotebookService.addFile(id, fichier);
                changer(d => ({ sources: [...d.sources, r.data!] }));
            } catch (error) {
                echec(error);
            } finally {
                toast.dismiss(envoi);
            }
        }
    };

    const ajouterCours = (courseId: number) => {
        setChoixCours(false);
        NotebookService.addCourse(id, courseId).then(r => changer(d => ({ sources: [...d.sources, r.data!] }))).catch(echec);
    };

    const ouvrir = async (source: NotebookSource, page?: number) => {
        if (source.type === 'COURSE') {
            window.open(getPathname({ href: `/courses/${source.courseId}`, locale }), '_blank');
            return;
        }
        // Ouvert avant d'attendre le fichier : après, le navigateur bloquerait la fenêtre
        const onglet = source.name.toLowerCase().endsWith('.pdf') ? window.open('', '_blank') : null;
        try {
            const adresse = URL.createObjectURL(await NotebookService.getFile(id, source.id));
            if (onglet) {
                onglet.location.href = adresse + (page ? `#page=${page}` : '');
            } else {
                const lien = document.createElement('a');
                lien.href = adresse;
                lien.download = source.name;
                lien.click();
            }
            setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
        } catch {
            onglet?.close();
            toast.error(t('fileError'));
        }
    };

    const ouvrirCitation = (citation: Citation) => {
        const source = sources.find(s => s.id === citation.sourceId);
        if (source) ouvrir(source, citation.page);
        else toast(t('sourceRemoved'));
    };

    const demander = async (question: string) => {
        try {
            const r = await NotebookService.ask(id, question, choisies);
            changer(d => ({ messages: [...d.messages, ...r.data!] }));
            return true;
        } catch (error) {
            echec(error);
            return false;
        }
    };

    const creer = async (type: ActivityType) => {
        setCreation(type);
        try {
            const r = await NotebookService.createActivity(id, type, choisies);
            changer(d => ({ activities: [r.data!, ...d.activities] }));
            setActivite(r.data!);
        } catch (error) {
            echec(error);
        } finally {
            setCreation(null);
        }
    };

    const supprimerActivite = (a: NotebookActivity) => {
        if (!window.confirm(t('confirmActivity'))) return;
        NotebookService.removeActivity(id, a.id).then(() => {
            changer(d => ({ activities: d.activities.filter(x => x.id !== a.id) }));
            setActivite(actuelle => actuelle?.id === a.id ? null : actuelle);
        }).catch(echec);
    };

    const retirer = (s: NotebookSource) => {
        if (!window.confirm(t('confirmSource', { name: s.name }))) return;
        NotebookService.removeSource(id, s.id)
            .then(() => changer(d => ({ sources: d.sources.filter(x => x.id !== s.id) }))).catch(echec);
    };

    const effacer = () => {
        if (!window.confirm(t('confirmChat'))) return;
        NotebookService.clearMessages(id).then(() => changer({ messages: [] })).catch(echec);
    };

    return (
        <div className="fixed inset-0 top-16 bg-gray-50 dark:bg-gray-950 flex overflow-hidden z-40">
            {gauche && (
                <aside className={`${PANNEAU} left-0 border-r`}>
                    <SourcesPanel
                        sources={sources}
                        exclues={exclues}
                        onExclure={setExclues}
                        onFichiers={ajouterFichiers}
                        onCours={() => setChoixCours(true)}
                        onOuvrir={ouvrir}
                        onRecommencer={s => NotebookService.retrySource(id, s.id).then(relire).catch(echec)}
                        onRetirer={retirer}
                        onFermer={() => setGauche(false)}
                    />
                </aside>
            )}

            <main className="flex-1 min-w-0 flex flex-col">
                <div className="h-16 shrink-0 border-b border-purple-100 dark:border-purple-800/50 flex items-center gap-3 px-4 bg-white dark:bg-gray-900">
                    {!gauche && (
                        <button type="button" onClick={() => setGauche(true)} className="flex items-center text-sm text-purple-600 dark:text-purple-400 font-medium">
                            <ChevronRight size={18} /> {t('sources')}
                        </button>
                    )}
                    <Link href="/notebook" aria-label={t('backToDashboard')} title={t('backToDashboard')} className="p-2 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-full">
                        <ArrowLeft size={18} />
                    </Link>
                    <input
                        value={titre}
                        onChange={e => setTitre(e.target.value)}
                        onBlur={renommer}
                        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                        maxLength={200}
                        aria-label={t('notebookTitle')}
                        className="flex-1 min-w-0 font-bold text-lg text-gray-800 dark:text-white bg-transparent outline-none focus:ring-1 focus:ring-purple-300 rounded px-2 py-1 truncate"
                    />
                    {!droite && (
                        <button type="button" onClick={() => setDroite(true)} className="flex items-center text-sm text-purple-600 dark:text-purple-400 font-medium">
                            {t('studio')} <ChevronLeft size={18} />
                        </button>
                    )}
                </div>
                {activite && <ActivityView key={activite.id} activity={activite} onFermer={() => setActivite(null)} />}
                {/* Gardée sous l'activité : une question en attente ou à moitié écrite n'est pas perdue */}
                <div className={activite ? 'hidden' : 'contents'}>
                    <Discussion
                        messages={messages}
                        nombreSources={choisies.length}
                        onQuestion={demander}
                        onCitation={ouvrirCitation}
                        onEffacer={effacer}
                    />
                </div>
            </main>

            {droite && (
                <aside className={`${PANNEAU} right-0 border-l`}>
                    <StudioPanel
                        activities={activities}
                        enCours={creation}
                        possible={choisies.length > 0}
                        onCreer={creer}
                        onOuvrir={setActivite}
                        onSupprimer={supprimerActivite}
                        onFermer={() => setDroite(false)}
                    />
                </aside>
            )}

            {choixCours && (
                <CoursePicker
                    dejaAjoutes={sources.flatMap(s => s.courseId ?? [])}
                    onChoisir={ajouterCours}
                    onFermer={() => setChoixCours(false)}
                />
            )}
        </div>
    );
}
