'use client';

/**
 * Les demandes de fusion d'un projet : leur liste, et la revue d'une demande. Le propriétaire et les mainteneurs
 * acceptent ou refusent chaque changement de la branche ; un changement accepté entre dans la version officielle.
 */

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useFormatter, useTranslations } from 'next-intl';
import { AlertTriangle, ArrowLeft, Check, CheckCheck, GitMerge, GitPullRequest, X } from 'lucide-react';
import { ApiError } from '@/lib/core/ApiError';
import type { Project } from '@/lib/services/ProjetsService';
import {
    MergeChange, MergeChangeKind, MergeChild, MergeRequest, MergeRequestsService, MergeVersion,
} from '@/lib/services/MergeRequestsService';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { diffMots, texteDesBlocs } from '@/utils/diffMots';

const messageErreur = (e: unknown, defaut: string) =>
    e instanceof ApiError ? ((e.body as { message?: string })?.message || defaut) : defaut;

const nom = (p?: { name?: string | null; email?: string | null } | null) => p?.name || p?.email || '?';

// ---------------------------------------------------------------------------------------------------------------

/** Les demandes du projet, ouvertes d'abord. */
export function DemandesProjet({ projet, onOuvrir }: { projet: Project; onOuvrir: (id: number) => void }) {
    const t = useTranslations('teacherDashboard.projects.merge');
    const format = useFormatter();
    const [demandes, setDemandes] = useState<MergeRequest[] | null>(null);

    useEffect(() => {
        let actif = true;
        MergeRequestsService.list(projet.id)
            .then(r => { if (actif) setDemandes(r.data ?? []); })
            .catch(() => { if (actif) setDemandes([]); });
        return () => { actif = false; };
    }, [projet.id]);

    const triees = [...(demandes ?? [])].sort((a, b) =>
        Number(a.status === 'CLOSED') - Number(b.status === 'CLOSED') || b.id - a.id);

    return (
        <div className="space-y-2" id="projet-demandes">
            <h3 className="text-sm font-bold uppercase tracking-wide text-gray-500">{t('title')}</h3>
            <p className="text-xs text-gray-500">{t('help')}</p>
            {demandes === null && <p className="text-sm text-gray-500">{t('loading')}</p>}
            {demandes?.length === 0 && <p className="text-sm text-gray-500">{t('none')}</p>}
            {triees.map(d => (
                <button
                    key={d.id}
                    data-demande={d.id}
                    data-statut={d.status}
                    onClick={() => onOuvrir(d.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-gray-100 px-3 py-2 text-left hover:border-purple-200 dark:border-gray-700 dark:hover:border-purple-800"
                >
                    <span className="flex min-w-0 items-center gap-2">
                        {d.status === 'OPEN'
                            ? <GitPullRequest className="h-4 w-4 shrink-0 text-green-600" />
                            : <GitMerge className="h-4 w-4 shrink-0 text-gray-400" />}
                        <span className="truncate font-medium text-gray-800 dark:text-gray-200">{d.title}</span>
                        <span className="shrink-0 text-xs text-gray-500">
                            {t('byOn', { name: nom(d.author), branch: d.branchName ?? '' })}
                            {d.createdAt && ` · ${format.dateTime(new Date(d.createdAt), { dateStyle: 'medium' })}`}
                        </span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${d.status === 'OPEN'
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200'
                        : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'}`}>
                        {t(`status.${d.status}`)}
                    </span>
                </button>
            ))}
        </div>
    );
}

// ---------------------------------------------------------------------------------------------------------------

/** Le formulaire qui ouvre une demande pour une de ses branches. */
export function NouvelleDemande({ projectId, branchId, nomBranche, onOuverte, onAnnuler }: {
    projectId: number;
    branchId: number;
    nomBranche: string;
    onOuverte: (d: MergeRequest) => void;
    onAnnuler: () => void;
}) {
    const t = useTranslations('teacherDashboard.projects.merge');
    const [titre, setTitre] = useState(nomBranche);
    const [message, setMessage] = useState('');
    const [envoi, setEnvoi] = useState(false);

    const envoyer = async (e: FormEvent) => {
        e.preventDefault();
        setEnvoi(true);
        try {
            const d = (await MergeRequestsService.open(projectId, branchId, titre.trim(), message.trim())).data;
            toast.success(t('opened'));
            if (d) onOuverte(d);
        } catch (err) {
            toast.error(messageErreur(err, t('actionError')));
        } finally {
            setEnvoi(false);
        }
    };

    return (
        <form id="form-demande-fusion" onSubmit={envoyer} className="space-y-2 rounded-xl border border-purple-200 bg-purple-50 p-3 text-sm dark:border-purple-900/50 dark:bg-purple-950/20">
            <input
                id="demande-titre"
                value={titre}
                maxLength={120}
                onChange={e => setTitre(e.target.value)}
                placeholder={t('titlePlaceholder')}
                className="w-full rounded-lg border border-gray-300 px-2 py-1.5 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
            />
            <textarea
                id="demande-message"
                value={message}
                maxLength={2000}
                rows={3}
                onChange={e => setMessage(e.target.value)}
                placeholder={t('messagePlaceholder')}
                className="w-full rounded-lg border border-gray-300 px-2 py-1.5 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
            />
            <div className="flex justify-end gap-2">
                <button type="button" onClick={onAnnuler} className="rounded-lg px-3 py-1.5 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">
                    {t('cancel')}
                </button>
                <button id="btn-envoyer-demande" type="submit" disabled={envoi || !titre.trim()}
                    className="flex items-center gap-1 rounded-lg bg-purple-600 px-3 py-1.5 font-semibold text-white hover:bg-purple-700 disabled:opacity-50">
                    <GitPullRequest className="h-4 w-4" /> {t('send')}
                </button>
            </div>
        </form>
    );
}

// ---------------------------------------------------------------------------------------------------------------

const COULEURS: Record<MergeChangeKind, string> = {
    NEW: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
    MODIFIED: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200',
    CONFLICT: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
    GONE: 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200',
};

/** La revue d'une demande : chaque changement, ses mots changés, et les décisions. */
export function RevueFusion({ projet, demandeId, onRetour }: { projet: Project; demandeId: number; onRetour: () => void }) {
    const t = useTranslations('teacherDashboard.projects.merge');
    const format = useFormatter();
    const [demande, setDemande] = useState<MergeRequest | null>(null);
    const [erreur, setErreur] = useState<string | null>(null);
    const [occupe, setOccupe] = useState<string | null>(null);
    const [clore, setClore] = useState(false);

    const charger = useCallback(async () => {
        try {
            setDemande((await MergeRequestsService.get(projet.id, demandeId)).data ?? null);
        } catch (e) {
            setErreur(messageErreur(e, t('loadError')));
        }
    }, [projet.id, demandeId, t]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial
        charger();
    }, [charger]);

    const changements = useMemo(() => demande?.changes ?? [], [demande]);
    const plusieursCours = projet.courses.length > 1;
    const sansConflit = changements.filter(c => !c.decision && (c.kind === 'NEW' || c.kind === 'MODIFIED'));

    /** Une décision sur un changement ; faux si elle a échoué (le message est montré). */
    const decider = async (c: MergeChange, accepter: boolean, silencieux = false): Promise<boolean> => {
        setOccupe(c.courseId + c.key);
        try {
            const r = accepter
                ? await MergeRequestsService.accept(projet.id, demandeId, c.courseId, c.key)
                : await MergeRequestsService.reject(projet.id, demandeId, c.courseId, c.key);
            if (r.data) setDemande(r.data);
            if (!silencieux) toast.success(accepter ? t('acceptedToast') : t('rejectedToast'));
            return true;
        } catch (e) {
            toast.error(messageErreur(e, t('actionError')));
            await charger();
            return false;
        } finally {
            setOccupe(null);
        }
    };

    /** Accepte un à un les changements sans conflit : chaque acceptation change les suivants, ils sont relus. */
    const toutAccepter = async () => {
        let n = 0;
        for (const c of sansConflit) {
            if (!(await decider(c, true, true))) break;
            n++;
        }
        if (n) toast.success(t('acceptedAll', { count: n }));
    };

    const fermer = async () => {
        try {
            const r = await MergeRequestsService.close(projet.id, demandeId);
            if (r.data) setDemande(r.data);
            toast.success(t('closedToast'));
        } catch (e) {
            toast.error(messageErreur(e, t('actionError')));
        }
    };

    if (erreur) {
        return (
            <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800">
                <Retour onRetour={onRetour} libelle={t('back', { title: projet.title })} />
                <p className="text-sm text-red-600">{erreur}</p>
            </div>
        );
    }
    if (!demande) return <div className="p-8 text-gray-500">{t('loading')}</div>;

    const ouverte = demande.status === 'OPEN';

    return (
        <div id="revue-fusion" data-demande={demande.id} data-statut={demande.status}
            className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800">
            <Retour onRetour={onRetour} libelle={t('back', { title: projet.title })} />

            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                    <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900 dark:text-white">
                        {ouverte ? <GitPullRequest className="h-5 w-5 text-green-600" /> : <GitMerge className="h-5 w-5 text-gray-400" />}
                        <span className="break-words">{demande.title}</span>
                    </h2>
                    <p className="text-sm text-gray-500">
                        {t('byOn', { name: nom(demande.author), branch: demande.branchName ?? '' })}
                        {demande.createdAt && ` · ${format.dateTime(new Date(demande.createdAt), { dateStyle: 'medium', timeStyle: 'short' })}`}
                    </p>
                    {!ouverte && (
                        <p id="demande-close" className="text-sm text-gray-500">
                            {t('closedBy', { name: nom(demande.closedBy) })}
                            {demande.closedAt && ` · ${format.dateTime(new Date(demande.closedAt), { dateStyle: 'medium', timeStyle: 'short' })}`}
                        </p>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {ouverte && demande.canReview && sansConflit.length > 0 && (
                        <button id="btn-tout-accepter" disabled={occupe !== null} onClick={() => void toutAccepter()}
                            className="flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50">
                            <CheckCheck className="h-4 w-4" /> {t('acceptAll', { count: sansConflit.length })}
                        </button>
                    )}
                    {ouverte && demande.canClose && (
                        <button id="btn-clore-demande" disabled={occupe !== null} onClick={() => setClore(true)}
                            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700">
                            {t('close')}
                        </button>
                    )}
                </div>
            </div>

            {demande.message && (
                <p id="demande-message-lu" className="whitespace-pre-wrap rounded-xl bg-gray-50 p-3 text-sm text-gray-700 dark:bg-gray-900 dark:text-gray-300">
                    {demande.message}
                </p>
            )}

            <div id="compteurs-demande" className="flex flex-wrap gap-4 text-sm text-gray-600 dark:text-gray-300">
                {ouverte && <span data-compteur="pending">{t('pending', { count: demande.pending ?? 0 })}</span>}
                <span data-compteur="accepted">{t('acceptedCount', { count: demande.accepted })}</span>
                <span data-compteur="rejected">{t('rejectedCount', { count: demande.rejected })}</span>
            </div>

            {ouverte && !demande.canReview && <p className="text-xs text-gray-500">{t('readOnlyHelp')}</p>}

            {ouverte && changements.length === 0 && (
                <p id="aucun-changement" className="rounded-xl border border-dashed border-gray-300 p-4 text-sm text-gray-500 dark:border-gray-600">
                    {t('noChanges')}
                </p>
            )}

            {ouverte && (
                <ol className="space-y-4" id="changements-demande">
                    {changements.map(c => (
                        <Changement
                            key={c.courseId + c.key}
                            c={c}
                            plusieursCours={plusieursCours}
                            peutDecider={demande.canReview}
                            occupe={occupe !== null}
                            enCours={occupe === c.courseId + c.key}
                            onDecider={accepter => void decider(c, accepter)}
                        />
                    ))}
                </ol>
            )}

            <ConfirmModal
                isOpen={clore}
                onClose={() => setClore(false)}
                onConfirm={() => { setClore(false); void fermer(); }}
                title={t('close')}
                message={t('closeMessage')}
                confirmText={t('close')}
                cancelText={t('cancel')}
                type="warning"
            />
        </div>
    );
}

function Retour({ onRetour, libelle }: { onRetour: () => void; libelle: string }) {
    return (
        <button id="btn-retour-projet" onClick={onRetour} className="flex items-center gap-1 text-sm text-purple-600 hover:underline">
            <ArrowLeft className="h-4 w-4" /> {libelle}
        </button>
    );
}

// ---------------------------------------------------------------------------------------------------------------

function Changement({ c, plusieursCours, peutDecider, occupe, enCours, onDecider }: {
    c: MergeChange;
    plusieursCours: boolean;
    peutDecider: boolean;
    occupe: boolean;
    enCours: boolean;
    onDecider: (accepter: boolean) => void;
}) {
    const t = useTranslations('teacherDashboard.projects.merge');
    const refuse = c.decision?.choice === 'REJECTED';

    return (
        <li data-changement={c.key} data-cours={c.courseId} data-genre={c.kind} data-decision={c.decision?.choice ?? ''}
            className={`space-y-3 rounded-xl border p-4 ${c.kind === 'CONFLICT'
                ? 'border-amber-300 dark:border-amber-800'
                : 'border-gray-200 dark:border-gray-700'} ${refuse ? 'opacity-70' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COULEURS[c.kind]}`}>{t(`kinds.${c.kind}`)}</span>
                        <span className="text-xs font-medium uppercase tracking-wide text-gray-500">{t(`types.${c.type}`)}</span>
                        <span className="font-semibold text-gray-900 dark:text-white">
                            {c.type === 'COURSE' ? t('plan', { title: c.courseTitle ?? c.title ?? '' }) : (c.title || t('untitled'))}
                        </span>
                    </div>
                    <p className="text-xs text-gray-500">
                        {c.type !== 'COURSE' && (c.place ? t('inPlace', { title: c.place }) : t('topLevel'))}
                        {plusieursCours && c.type !== 'COURSE' && ` · ${t('inCourse', { title: c.courseTitle ?? '' })}`}
                        {c.kind === 'NEW' && c.newElements > 1 && ` · ${t('newElements', { count: c.newElements })}`}
                    </p>
                    {refuse && (
                        <p className="text-xs font-medium text-red-700 dark:text-red-300" data-refuse>
                            {t('rejectedBy', { name: nom(c.decision?.by) })}
                        </p>
                    )}
                </div>
                {peutDecider && (
                    <div className="flex shrink-0 gap-2">
                        <button data-accepter={c.key} disabled={occupe || c.kind === 'GONE'} onClick={() => onDecider(true)}
                            title={c.kind === 'GONE' ? t('goneHelp') : undefined}
                            className="flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-40">
                            <Check className="h-4 w-4" /> {enCours ? '…' : t('accept')}
                        </button>
                        {!refuse && (
                            <button data-refuser={c.key} disabled={occupe} onClick={() => onDecider(false)}
                                className="flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-40 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700">
                                <X className="h-4 w-4" /> {t('reject')}
                            </button>
                        )}
                    </div>
                )}
            </div>

            {c.kind === 'CONFLICT' && (
                <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {t('conflictHelp')}
                </p>
            )}
            {c.kind === 'GONE' && <p className="text-xs text-gray-600 dark:text-gray-400">{t('goneHelp')}</p>}

            {c.textChanged && c.kind === 'CONFLICT' && (
                <>
                    <Textes titre={t('officialSinceCopy')} avant={c.base} apres={c.official} />
                    <Textes titre={t('inBranch')} avant={c.base} apres={c.branch} />
                </>
            )}
            {c.textChanged && c.kind === 'GONE' && <Textes titre={t('inBranch')} avant={c.base} apres={c.branch} />}
            {c.textChanged && c.kind === 'MODIFIED' && <Textes titre={t('officialToBranch')} avant={c.official ?? c.base} apres={c.branch} />}
            {c.kind === 'NEW' && <Textes titre={t('newContent')} avant={null} apres={c.branch} />}

            <Structure c={c} />
        </li>
    );
}

/** Les champs d'un élément qui changent d'une version à l'autre, mot par mot. */
function Textes({ titre, avant, apres }: { titre: string; avant?: MergeVersion | null; apres?: MergeVersion | null }) {
    const t = useTranslations('teacherDashboard.projects.merge');
    const champs: Array<[string, string, string]> = [
        ['title', avant?.title ?? '', apres?.title ?? ''],
        ['introduction', avant?.introduction ?? '', apres?.introduction ?? ''],
        ['content', texteDesBlocs(avant?.content), texteDesBlocs(apres?.content)],
        ['exerciseType', avant?.exerciseType ?? '', apres?.exerciseType ?? ''],
        ['maxScore', avant?.maxScore != null ? String(avant.maxScore) : '', apres?.maxScore != null ? String(apres.maxScore) : ''],
    ];
    const differents = champs.filter(([, a, b]) => a !== b);
    if (differents.length === 0) return null;
    return (
        <div className="space-y-2" data-textes>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{titre}</h4>
            <dl className="space-y-2">
                {differents.map(([champ, a, b]) => (
                    <div key={champ} data-champ={champ} className="grid gap-1 sm:grid-cols-[110px_1fr]">
                        <dt className="text-xs font-medium text-gray-500">{t(`fields.${champ}`)}</dt>
                        <dd><DiffTexte avant={a} apres={b} /></dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

function DiffTexte({ avant, apres }: { avant: string; apres: string }) {
    const morceaux = useMemo(() => diffMots(avant, apres), [avant, apres]);
    return (
        <div className="whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-2 text-sm leading-relaxed text-gray-800 dark:bg-gray-900 dark:text-gray-200">
            {morceaux.map((m, i) => m.type === 'meme'
                ? <span key={i}>{m.texte}</span>
                : m.type === 'retire'
                    ? <del key={i} data-mot="retire" className="rounded bg-red-100 text-red-800 line-through decoration-red-500 dark:bg-red-900/40 dark:text-red-200">{m.texte}</del>
                    : <ins key={i} data-mot="ajoute" className="rounded bg-green-100 text-green-800 no-underline dark:bg-green-900/40 dark:text-green-200">{m.texte}</ins>)}
        </div>
    );
}

/** Les enfants ajoutés, retirés ou remis dans un autre ordre par la branche. */
function Structure({ c }: { c: MergeChange }) {
    const t = useTranslations('teacherDashboard.projects.merge');
    const enfants = c.branch?.children ?? [];
    const titre = (e: MergeChild) => e.title || t('untitled');
    if (!c.added.length && !c.removed.length && !c.reordered && !(c.kind === 'NEW' && enfants.length)) return null;
    return (
        <div className="space-y-1 text-sm" data-structure>
            {c.kind === 'NEW' && enfants.length > 0 && (
                <Liste titre={t('contains')} elements={enfants.map(e => ({ cle: e.key, texte: `${t(`types.${e.type ?? 'NOTION'}`)} · ${titre(e)}` }))} couleur="text-gray-700 dark:text-gray-300" />
            )}
            {c.added.length > 0 && (
                <Liste titre={t('added')} couleur="text-green-700 dark:text-green-300" data="ajoute"
                    elements={c.added.map(e => ({ cle: e.key, texte: titre(e) + (e.elsewhere ? ` (${t('movedFrom', { title: e.elsewhere })})` : '') }))} />
            )}
            {c.removed.length > 0 && (
                <Liste titre={t('removed')} couleur="text-red-700 dark:text-red-300" data="retire"
                    elements={c.removed.map(e => ({ cle: e.key, texte: titre(e) + (e.elsewhere ? ` (${t('movedTo', { title: e.elsewhere })})` : '') }))} />
            )}
            {c.reordered && (
                <Liste titre={t('newOrder')} couleur="text-gray-700 dark:text-gray-300" data="ordre" numerotee
                    elements={enfants.map(e => ({ cle: e.key, texte: titre(e) }))} />
            )}
        </div>
    );
}

function Liste({ titre, elements, couleur, data, numerotee }: {
    titre: string;
    elements: Array<{ cle: string; texte: string }>;
    couleur: string;
    data?: string;
    numerotee?: boolean;
}) {
    const Balise = numerotee ? 'ol' : 'ul';
    return (
        <div data-liste={data}>
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">{titre}</span>
            <Balise className={`ml-5 ${numerotee ? 'list-decimal' : 'list-disc'} ${couleur}`}>
                {elements.map(e => <li key={e.cle} data-cle={e.cle}>{e.texte}</li>)}
            </Balise>
        </div>
    );
}
