'use client';

/**
 * « Mes projets » : des cours écrits à plusieurs. Le propriétaire gère le projet (cours, membres, rôles) ; les
 * mainteneurs écrivent dans la version officielle des cours, les contributeurs dans leurs branches.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import { BookOpen, Check, FolderGit2, GitBranch, GitPullRequest, LogOut, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { ApiError } from '@/lib/core/ApiError';
import { CourseControllerService } from '@/lib';
import { ClassesDeCoursService } from '@/lib/services/ClassesDeCoursService';
import { MemberRole, Project, ProjetsService } from '@/lib/services/ProjetsService';
import { Branch, BranchesService } from '@/lib/services/BranchesService';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { DemandesProjet, NouvelleDemande, RevueFusion } from './FusionsProjet';

interface Choix {
    id: number;
    title: string;
}

const messageErreur = (e: unknown, defaut: string) =>
    e instanceof ApiError ? ((e.body as { message?: string })?.message || defaut) : defaut;

export default function ProjetsView() {
    const t = useTranslations('teacherDashboard.projects');
    const { user } = useAuth();
    const parametres = useSearchParams();
    const [projets, setProjets] = useState<Project[] | null>(null);
    const [indisponible, setIndisponible] = useState(false);
    // L'adresse peut nommer un projet et une de ses demandes de fusion (lien d'une notification)
    const [choisi, setChoisiEtat] = useState<number | null>(() => Number(parametres.get('projet')) || null);
    const [demande, setDemandeEtat] = useState<number | null>(() => Number(parametres.get('demande')) || null);
    const [mesCours, setMesCours] = useState<Choix[]>([]);
    const [mesClasses, setMesClasses] = useState<Choix[]>([]);
    const [creation, setCreation] = useState(false);
    const [aSupprimer, setASupprimer] = useState<Project | null>(null);

    const charger = useCallback(async () => {
        try {
            const r = await ProjetsService.mine();
            setProjets(r.data ?? []);
        } catch (e) {
            if (e instanceof ApiError && e.status === 501) setIndisponible(true);
            else toast.error(messageErreur(e, t('loadError')));
            setProjets([]);
        }
    }, [t]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial
        charger();
    }, [charger]);

    useEffect(() => {
        if (!user?.id) return;
        CourseControllerService.getAuthorCourses(String(user.id))
            .then(r => setMesCours(((r.data ?? []) as Array<{ id?: number; title?: string }>)
                .filter(c => typeof c.id === 'number').map(c => ({ id: c.id!, title: c.title ?? '' }))))
            .catch(() => setMesCours([]));
        ClassesDeCoursService.getMyClasses()
            .then(r => setMesClasses(((r.data ?? []) as Array<{ id?: number; name?: string }>)
                .filter(c => typeof c.id === 'number').map(c => ({ id: c.id!, title: c.name ?? '' }))))
            .catch(() => setMesClasses([]));
    }, [user?.id]);

    const invitations = useMemo(() => (projets ?? []).filter(p => p.myStatus === 'INVITED'), [projets]);
    const actifs = useMemo(() => (projets ?? []).filter(p => p.myStatus !== 'INVITED'), [projets]);
    const projet = actifs.find(p => p.id === choisi) ?? null;

    /** Garde le projet et la demande ouverts dans l'adresse : la recharger ou la copier les rouvre. */
    const garderDansAdresse = (p: number | null, d: number | null) => {
        const url = new URL(window.location.href);
        if (p) url.searchParams.set('projet', String(p)); else url.searchParams.delete('projet');
        if (d) url.searchParams.set('demande', String(d)); else url.searchParams.delete('demande');
        window.history.replaceState(window.history.state, '', url);
    };
    const setChoisi = (p: number | null) => {
        setChoisiEtat(p);
        setDemandeEtat(null);
        garderDansAdresse(p, null);
    };
    const setDemande = (d: number | null) => {
        setDemandeEtat(d);
        garderDansAdresse(choisi, d);
    };

    /** Remplace un projet dans la liste après une réponse du serveur. */
    const remplacer = (p: Project | null | undefined, id: number) =>
        setProjets(prev => (prev ?? []).flatMap(x => (x.id !== id ? [x] : p ? [p] : [])));

    const agir = async (action: () => Promise<{ data?: Project | null }>, id: number, succes: string) => {
        try {
            const r = await action();
            remplacer(r.data, id);
            toast.success(succes);
            return true;
        } catch (e) {
            toast.error(messageErreur(e, t('actionError')));
            return false;
        }
    };

    if (projets === null) {
        return <div className="p-8 text-gray-500">{t('loading')}</div>;
    }

    if (indisponible) {
        return (
            <div id="vue-projets" data-indisponible className="rounded-2xl border border-gray-200 bg-white p-8 text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                {t('unavailable')}
            </div>
        );
    }

    return (
        <div className="space-y-6" id="vue-projets">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
                        <FolderGit2 className="h-6 w-6 text-purple-600" /> {t('title')}
                    </h1>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('subtitle')}</p>
                </div>
                <button
                    id="btn-nouveau-projet"
                    onClick={() => setCreation(true)}
                    className="flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2 font-semibold text-white hover:bg-purple-700"
                >
                    <Plus className="h-4 w-4" /> {t('new')}
                </button>
            </div>

            {invitations.length > 0 && (
                <section className="space-y-3" id="invitations-projets">
                    <h2 className="text-sm font-bold uppercase tracking-wide text-gray-500">{t('invitations')}</h2>
                    {invitations.map(p => {
                        const moi = p.members.find(m => m.id === user?.id);
                        return (
                            <div key={p.id} data-invitation={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-200 bg-purple-50 p-4 dark:border-purple-900/50 dark:bg-purple-950/20">
                                <div>
                                    <div className="font-semibold text-gray-900 dark:text-white">{p.title}</div>
                                    <div className="text-sm text-gray-600 dark:text-gray-400">
                                        {t('invitedBy', { name: p.owner.name ?? '' })} · {moi ? t(`roles.${moi.role}`) : ''}
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        data-repondre="oui"
                                        onClick={() => agir(() => ProjetsService.answer(p.id, true), p.id, t('accepted'))}
                                        className="flex items-center gap-1 rounded-lg bg-purple-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-purple-700"
                                    >
                                        <Check className="h-4 w-4" /> {t('accept')}
                                    </button>
                                    <button
                                        data-repondre="non"
                                        onClick={() => agir(() => ProjetsService.answer(p.id, false), p.id, t('declined'))}
                                        className="flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                                    >
                                        <X className="h-4 w-4" /> {t('decline')}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </section>
            )}

            <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
                <section className="space-y-2" id="liste-projets">
                    {actifs.length === 0 && (
                        <div className="rounded-2xl border border-dashed border-gray-300 p-6 text-sm text-gray-500 dark:border-gray-600">
                            {t('empty')}
                        </div>
                    )}
                    {actifs.map(p => (
                        <button
                            key={p.id}
                            data-projet={p.id}
                            onClick={() => setChoisi(p.id)}
                            className={`w-full rounded-2xl border p-4 text-left transition ${p.id === choisi
                                ? 'border-purple-400 bg-purple-50 dark:border-purple-700 dark:bg-purple-950/30'
                                : 'border-gray-200 bg-white hover:border-purple-200 dark:border-gray-700 dark:bg-gray-800'}`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-gray-900 dark:text-white">{p.title}</span>
                                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                                    {t(`roles.${p.myRole}`)}
                                </span>
                            </div>
                            <div className="mt-1 text-xs text-gray-500">
                                {t('counts', { courses: p.courses.length, members: p.members.filter(m => m.status === 'ACTIVE').length + 1 })}
                            </div>
                        </button>
                    ))}
                </section>

                <section>
                    {projet && demande ? (
                        <RevueFusion
                            key={`${projet.id}-${demande}`}
                            projet={projet}
                            demandeId={demande}
                            onRetour={() => setDemande(null)}
                        />
                    ) : projet ? (
                        <DetailProjet
                            key={projet.id}
                            projet={projet}
                            moiId={String(user?.id ?? '')}
                            mesCours={mesCours}
                            mesClasses={mesClasses}
                            agir={agir}
                            onOuvrirDemande={setDemande}
                            onSupprimer={() => setASupprimer(projet)}
                            onQuitter={async () => {
                                try {
                                    await ProjetsService.removeMember(projet.id, String(user?.id));
                                    remplacer(null, projet.id);
                                    setChoisi(null);
                                    toast.success(t('left'));
                                } catch (e) {
                                    toast.error(messageErreur(e, t('actionError')));
                                }
                            }}
                        />
                    ) : (
                        <div className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-gray-600">
                            {t('pick')}
                        </div>
                    )}
                </section>
            </div>

            {creation && (
                <NouveauProjet
                    mesCours={mesCours}
                    mesClasses={mesClasses}
                    onClose={() => setCreation(false)}
                    onCree={p => {
                        setProjets(prev => [...(prev ?? []), p]);
                        setChoisi(p.id);
                        setCreation(false);
                    }}
                />
            )}

            <ConfirmModal
                isOpen={!!aSupprimer}
                onClose={() => setASupprimer(null)}
                onConfirm={async () => {
                    const p = aSupprimer;
                    setASupprimer(null);
                    if (!p) return;
                    try {
                        await ProjetsService.remove(p.id);
                        remplacer(null, p.id);
                        setChoisi(null);
                        toast.success(t('deleted'));
                    } catch (e) {
                        toast.error(messageErreur(e, t('actionError')));
                    }
                }}
                title={t('deleteTitle')}
                message={t('deleteMessage', { title: aSupprimer?.title ?? '' })}
                confirmText={t('delete')}
                cancelText={t('cancel')}
                type="danger"
            />
        </div>
    );
}

// ---------------------------------------------------------------------------------------------------------------

interface DetailProps {
    projet: Project;
    moiId: string;
    mesCours: Choix[];
    mesClasses: Choix[];
    agir: (action: () => Promise<{ data?: Project | null }>, id: number, succes: string) => Promise<boolean>;
    onOuvrirDemande: (id: number) => void;
    onSupprimer: () => void;
    onQuitter: () => void;
}

function DetailProjet({ projet, moiId, mesCours, mesClasses, agir, onOuvrirDemande, onSupprimer, onQuitter }: DetailProps) {
    const t = useTranslations('teacherDashboard.projects');
    const proprietaire = projet.myRole === 'OWNER';
    const ecrit = projet.myRole !== 'CONTRIBUTOR';
    const [titre, setTitre] = useState(projet.title);
    const [description, setDescription] = useState(projet.description ?? '');
    const [classe, setClasse] = useState<string>(projet.targetClassId ? String(projet.targetClassId) : '');
    const [coursAjoute, setCoursAjoute] = useState('');
    const [email, setEmail] = useState('');
    const [role, setRole] = useState<MemberRole>('CONTRIBUTOR');
    const libres = mesCours.filter(c => !projet.courses.some(x => x.id === c.id));
    const modifie = titre !== projet.title || description !== (projet.description ?? '')
        || classe !== (projet.targetClassId ? String(projet.targetClassId) : '');

    return (
        <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800" id="detail-projet" data-projet={projet.id}>
            {/* En-tête */}
            {proprietaire ? (
                <div className="space-y-3">
                    <input
                        id="projet-titre"
                        value={titre}
                        onChange={e => setTitre(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-lg font-bold dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                    />
                    <textarea
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                        placeholder={t('descriptionPlaceholder')}
                        rows={2}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                    />
                    <label className="block text-sm text-gray-600 dark:text-gray-400">
                        {t('targetClass')}
                        <select
                            value={classe}
                            onChange={e => setClasse(e.target.value)}
                            className="ml-2 rounded-lg border border-gray-300 px-2 py-1 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                        >
                            <option value="">{t('noClass')}</option>
                            {mesClasses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                        </select>
                    </label>
                    <p className="text-xs text-gray-500">{t('targetClassHelp')}</p>
                    <div className="flex flex-wrap gap-2">
                        <button
                            disabled={!modifie || !titre.trim()}
                            onClick={() => agir(() => ProjetsService.update(projet.id, {
                                title: titre, description, targetClassId: classe ? Number(classe) : null,
                            }), projet.id, t('saved'))}
                            className="rounded-lg bg-purple-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-40"
                        >
                            {t('save')}
                        </button>
                        <button
                            id="btn-supprimer-projet"
                            onClick={onSupprimer}
                            className="flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30"
                        >
                            <Trash2 className="h-4 w-4" /> {t('delete')}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="space-y-1">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">{projet.title}</h2>
                    {projet.description && <p className="text-sm text-gray-600 dark:text-gray-400">{projet.description}</p>}
                    <p className="text-sm text-gray-500">
                        {t('ownedBy', { name: projet.owner.name ?? '' })} · {t(`roles.${projet.myRole}`)}
                        {projet.targetClassName ? ` · ${t('forClass', { name: projet.targetClassName })}` : ''}
                    </p>
                    <p className="text-xs text-gray-500" data-role-aide>{t(`roleHelp.${projet.myRole}`)}</p>
                    <button
                        id="btn-quitter-projet"
                        onClick={onQuitter}
                        className="mt-2 flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                    >
                        <LogOut className="h-4 w-4" /> {t('leave')}
                    </button>
                </div>
            )}

            {/* Cours */}
            <div className="space-y-2" id="projet-cours">
                <h3 className="text-sm font-bold uppercase tracking-wide text-gray-500">{t('courses')}</h3>
                {projet.courses.length === 0 && <p className="text-sm text-gray-500">{t('noCourses')}</p>}
                {projet.courses.map(c => (
                    <div key={c.id} data-cours={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 px-3 py-2 dark:border-gray-700">
                        <div className="flex items-center gap-2">
                            <BookOpen className="h-4 w-4 text-purple-600" />
                            <span className="font-medium text-gray-800 dark:text-gray-200">{c.title}</span>
                            {c.status && <span className="text-xs text-gray-500">{t(`status.${c.status}`)}</span>}
                        </div>
                        <div className="flex items-center gap-3 text-sm">
                            {/* Un contributeur y lit la version officielle et écrit dans ses branches */}
                            <Link href={`/editor?courseId=${c.id}`} data-ouvrir-cours={c.id} className="font-semibold text-purple-600 hover:underline">
                                {ecrit ? t('edit') : t('openEditor')}
                            </Link>
                            {proprietaire && (
                                <button
                                    data-retirer-cours={c.id}
                                    onClick={() => agir(() => ProjetsService.removeCourse(projet.id, c.id), projet.id, t('courseRemoved'))}
                                    className="text-gray-400 hover:text-red-600"
                                    title={t('removeCourse')}
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    </div>
                ))}
                {proprietaire && libres.length > 0 && (
                    <div className="flex gap-2">
                        <select
                            id="projet-cours-ajout"
                            value={coursAjoute}
                            onChange={e => setCoursAjoute(e.target.value)}
                            className="flex-1 rounded-lg border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                        >
                            <option value="">{t('pickCourse')}</option>
                            {libres.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                        </select>
                        <button
                            id="btn-ajouter-cours"
                            disabled={!coursAjoute}
                            onClick={async () => {
                                if (await agir(() => ProjetsService.addCourse(projet.id, Number(coursAjoute)), projet.id, t('courseAdded'))) {
                                    setCoursAjoute('');
                                }
                            }}
                            className="rounded-lg bg-purple-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-40"
                        >
                            {t('addCourse')}
                        </button>
                    </div>
                )}
            </div>

            <BranchesProjet projet={projet} onOuvrirDemande={onOuvrirDemande} />

            <DemandesProjet projet={projet} onOuvrir={onOuvrirDemande} />

            {/* Membres */}
            <div className="space-y-2" id="projet-membres">
                <h3 className="text-sm font-bold uppercase tracking-wide text-gray-500">{t('members')}</h3>
                <div className="flex items-center justify-between rounded-xl border border-gray-100 px-3 py-2 dark:border-gray-700">
                    <span className="text-gray-800 dark:text-gray-200">{projet.owner.name}</span>
                    <span className="text-xs font-semibold text-gray-500">{t('roles.OWNER')}</span>
                </div>
                {projet.members.map(m => (
                    <div key={m.id} data-membre={m.email ?? m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 px-3 py-2 dark:border-gray-700">
                        <div>
                            <span className="text-gray-800 dark:text-gray-200">{m.name ?? m.email}</span>
                            {m.status === 'INVITED' && (
                                <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                                    {t('pending')}
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            {proprietaire ? (
                                <select
                                    data-role-membre={m.email ?? m.id}
                                    value={m.role}
                                    onChange={e => agir(() => ProjetsService.changeRole(projet.id, m.id, e.target.value as MemberRole), projet.id, t('roleChanged'))}
                                    className="rounded-lg border border-gray-300 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                                >
                                    <option value="MAINTAINER">{t('roles.MAINTAINER')}</option>
                                    <option value="CONTRIBUTOR">{t('roles.CONTRIBUTOR')}</option>
                                </select>
                            ) : (
                                <span className="text-xs font-semibold text-gray-500">{t(`roles.${m.role}`)}</span>
                            )}
                            {proprietaire && m.id !== moiId && (
                                <button
                                    data-retirer-membre={m.email ?? m.id}
                                    onClick={() => agir(async () => {
                                        await ProjetsService.removeMember(projet.id, m.id);
                                        return ProjetsService.get(projet.id);
                                    }, projet.id, t('memberRemoved'))}
                                    className="text-gray-400 hover:text-red-600"
                                    title={t('removeMember')}
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    </div>
                ))}
                {proprietaire && (
                    <div className="space-y-2 pt-2">
                        <div className="flex flex-wrap gap-2">
                            <input
                                id="projet-invite-email"
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder={t('emailPlaceholder')}
                                className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                            />
                            <select
                                id="projet-invite-role"
                                value={role}
                                onChange={e => setRole(e.target.value as MemberRole)}
                                className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                            >
                                <option value="CONTRIBUTOR">{t('roles.CONTRIBUTOR')}</option>
                                <option value="MAINTAINER">{t('roles.MAINTAINER')}</option>
                            </select>
                            <button
                                id="btn-inviter"
                                disabled={!email.trim()}
                                onClick={async () => {
                                    if (await agir(() => ProjetsService.invite(projet.id, email.trim(), role), projet.id, t('invited'))) {
                                        setEmail('');
                                    }
                                }}
                                className="flex items-center gap-1 rounded-lg bg-purple-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-40"
                            >
                                <UserPlus className="h-4 w-4" /> {t('invite')}
                            </button>
                        </div>
                        <p className="text-xs text-gray-500">{t(`roleHelp.${role}`)}</p>
                    </div>
                )}
            </div>
        </div>
    );
}

// ---------------------------------------------------------------------------------------------------------------

/**
 * Les branches du projet : chaque membre lit celles des autres et écrit dans les siennes. Une branche couvre tous les
 * cours du projet : elle s'ouvre dans l'éditeur, cours par cours.
 */
function BranchesProjet({ projet, onOuvrirDemande }: { projet: Project; onOuvrirDemande: (id: number) => void }) {
    const t = useTranslations('teacherDashboard.projects');
    const [branches, setBranches] = useState<Branch[] | null>(null);
    const [nom, setNom] = useState('');
    const [aSupprimer, setASupprimer] = useState<Branch | null>(null);
    const [demandePour, setDemandePour] = useState<number | null>(null);

    const charger = useCallback(async () => {
        try {
            setBranches((await BranchesService.list(projet.id)).data ?? []);
        } catch {
            setBranches([]);
        }
    }, [projet.id]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial
        charger();
    }, [charger]);

    const creer = async () => {
        if (!nom.trim()) return;
        try {
            await BranchesService.create(projet.id, nom.trim());
            toast.success(t('branchCreated', { name: nom.trim() }));
            setNom('');
            await charger();
        } catch (e) {
            toast.error(messageErreur(e, t('actionError')));
        }
    };

    const supprimer = async (b: Branch) => {
        try {
            await BranchesService.remove(projet.id, b.id);
            toast.success(t('branchDeleted', { name: b.name }));
            await charger();
        } catch (e) {
            toast.error(messageErreur(e, t('actionError')));
        }
    };

    // Les siennes d'abord
    const triees = [...(branches ?? [])].sort((a, b) => Number(b.mine) - Number(a.mine));

    return (
        <div className="space-y-2" id="projet-branches">
            <h3 className="text-sm font-bold uppercase tracking-wide text-gray-500">{t('branches')}</h3>
            <p className="text-xs text-gray-500">{t('branchesHelp')}</p>
            {branches === null && <p className="text-sm text-gray-500">{t('loading')}</p>}
            {branches?.length === 0 && <p className="text-sm text-gray-500">{t('noBranches')}</p>}
            {triees.map(b => (
                <div key={b.id} data-branche={b.id} className="space-y-1 rounded-xl border border-gray-100 px-3 py-2 dark:border-gray-700">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2">
                            <GitBranch className="h-4 w-4 shrink-0 text-purple-600" />
                            <span className="truncate font-medium text-gray-800 dark:text-gray-200">{b.name}</span>
                            <span className="shrink-0 text-xs text-gray-500">
                                {b.mine ? t('yourBranch') : t('branchOf', { name: b.owner.name || b.owner.email || '?' })}
                                {' · '}{t('branchChanges', { count: b.changes })}
                            </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                            {b.openMergeRequest ? (
                                <button
                                    data-voir-demande={b.openMergeRequest}
                                    onClick={() => onOuvrirDemande(b.openMergeRequest!)}
                                    className="flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 hover:bg-green-200 dark:bg-green-900/40 dark:text-green-200"
                                >
                                    <GitPullRequest className="h-3 w-3" /> {t('merge.openRequest', { id: b.openMergeRequest })}
                                </button>
                            ) : b.mine && b.changes > 0 && demandePour !== b.id && (
                                <button
                                    data-demander-fusion={b.id}
                                    onClick={() => setDemandePour(b.id)}
                                    className="flex items-center gap-1 rounded-lg border border-purple-300 px-2 py-0.5 text-xs font-medium text-purple-700 hover:bg-purple-50 dark:border-purple-700 dark:text-purple-300 dark:hover:bg-purple-900/40"
                                >
                                    <GitPullRequest className="h-3 w-3" /> {t('merge.request')}
                                </button>
                            )}
                            {(b.mine || projet.myRole === 'OWNER') && (
                                <button
                                    data-supprimer-branche={b.id}
                                    onClick={() => setASupprimer(b)}
                                    className="text-gray-400 hover:text-red-600"
                                    title={t('deleteBranch')}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    </div>
                    {demandePour === b.id && (
                        <NouvelleDemande
                            projectId={projet.id}
                            branchId={b.id}
                            nomBranche={b.name}
                            onAnnuler={() => setDemandePour(null)}
                            onOuverte={d => { setDemandePour(null); onOuvrirDemande(d.id); }}
                        />
                    )}
                    {projet.courses.length > 0 && (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 pl-6 text-xs">
                            {projet.courses.map(c => (
                                <Link
                                    key={c.id}
                                    href={`/editor?courseId=${c.id}&branch=${b.id}`}
                                    data-ouvrir-branche={`${b.id}-${c.id}`}
                                    className="text-purple-600 hover:underline"
                                >
                                    {c.title}
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            ))}
            {projet.myStatus !== 'INVITED' && (
                <div className="flex gap-2">
                    <input
                        id="projet-branche-nom"
                        value={nom}
                        maxLength={80}
                        onChange={e => setNom(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') void creer(); }}
                        placeholder={t('branchNamePlaceholder')}
                        className="flex-1 rounded-lg border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                    />
                    <button
                        id="btn-projet-creer-branche"
                        onClick={creer}
                        disabled={!nom.trim()}
                        className="flex items-center gap-1 rounded-lg bg-purple-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
                    >
                        <Plus className="h-4 w-4" /> {t('createBranch')}
                    </button>
                </div>
            )}
            <ConfirmModal
                isOpen={aSupprimer !== null}
                onClose={() => setASupprimer(null)}
                onConfirm={() => {
                    if (aSupprimer) void supprimer(aSupprimer);
                    setASupprimer(null);
                }}
                title={t('deleteBranch')}
                message={t('deleteBranchMessage', { name: aSupprimer?.name ?? '' })}
                confirmText={t('deleteBranch')}
                cancelText={t('cancel')}
                type="danger"
            />
        </div>
    );
}

// ---------------------------------------------------------------------------------------------------------------

function NouveauProjet({ mesCours, mesClasses, onClose, onCree }: {
    mesCours: Choix[];
    mesClasses: Choix[];
    onClose: () => void;
    onCree: (p: Project) => void;
}) {
    const t = useTranslations('teacherDashboard.projects');
    const [titre, setTitre] = useState('');
    const [description, setDescription] = useState('');
    const [classe, setClasse] = useState('');
    const [cours, setCours] = useState<number[]>([]);
    const [envoi, setEnvoi] = useState(false);

    const creer = async () => {
        setEnvoi(true);
        try {
            const r = await ProjetsService.create({
                title: titre.trim(), description, targetClassId: classe ? Number(classe) : null, courseIds: cours,
            });
            if (r.data) {
                toast.success(t('created'));
                onCree(r.data);
            }
        } catch (e) {
            toast.error(messageErreur(e, t('actionError')));
        } finally {
            setEnvoi(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" id="fenetre-nouveau-projet">
            <div className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-800">
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">{t('new')}</h2>
                <input
                    id="nouveau-projet-titre"
                    value={titre}
                    onChange={e => setTitre(e.target.value)}
                    placeholder={t('titlePlaceholder')}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                />
                <textarea
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder={t('descriptionPlaceholder')}
                    rows={2}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                />
                <div>
                    <div className="mb-1 text-sm font-semibold text-gray-700 dark:text-gray-300">{t('courses')}</div>
                    <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-gray-200 p-2 dark:border-gray-700">
                        {mesCours.length === 0 && <p className="text-sm text-gray-500">{t('noOwnCourses')}</p>}
                        {mesCours.map(c => (
                            <label key={c.id} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                                <input
                                    type="checkbox"
                                    data-choix-cours={c.id}
                                    checked={cours.includes(c.id)}
                                    onChange={e => setCours(prev => e.target.checked ? [...prev, c.id] : prev.filter(x => x !== c.id))}
                                />
                                {c.title}
                            </label>
                        ))}
                    </div>
                </div>
                <label className="block text-sm text-gray-600 dark:text-gray-400">
                    {t('targetClass')}
                    <select
                        value={classe}
                        onChange={e => setClasse(e.target.value)}
                        className="ml-2 rounded-lg border border-gray-300 px-2 py-1 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                    >
                        <option value="">{t('noClass')}</option>
                        {mesClasses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </select>
                </label>
                <div className="flex justify-end gap-2">
                    <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">
                        {t('cancel')}
                    </button>
                    <button
                        id="btn-creer-projet"
                        disabled={!titre.trim() || envoi}
                        onClick={creer}
                        className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-40"
                    >
                        {t('create')}
                    </button>
                </div>
            </div>
        </div>
    );
}
