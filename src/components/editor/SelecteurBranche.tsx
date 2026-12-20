'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { GitBranch, GitPullRequest, Lock, Plus, Trash2 } from 'lucide-react';
import type { Branch, CourseBranches } from '@/lib/services/BranchesService';
import { NouvelleDemande } from '@/components/dashboard/teacher/FusionsProjet';

interface SelecteurBrancheProps {
  infos: CourseBranches;
  /** Branche ouverte dans l'éditeur, null pour la version officielle. */
  branche: number | null;
  lectureSeule: boolean;
  /** Vrai pendant un changement de version : les commandes attendent. */
  occupe: boolean;
  onChoisir: (branche: number | null) => void;
  onCreer: (nom: string) => Promise<boolean>;
  onSupprimer: (branche: Branch) => Promise<void>;
  /** Enregistre ce qui attend avant une demande de fusion : faux si l'enregistrement échoue. */
  onPreparerFusion: () => Promise<boolean>;
  /** Une demande de fusion vient d'être ouverte : les branches sont relues. */
  onFusionDemandee: () => void;
}

/**
 * Au-dessus du texte d'un cours de projet : la version ouverte (officielle ou une branche), le passage d'une version à
 * l'autre, et la création ou la suppression de ses propres branches.
 */
export default function SelecteurBranche({
  infos, branche, lectureSeule, occupe, onChoisir, onCreer, onSupprimer, onPreparerFusion, onFusionDemandee,
}: SelecteurBrancheProps) {
  const t = useTranslations('editor.branches');
  const [nom, setNom] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const [demande, setDemande] = useState(false);

  const miennes = infos.branches.filter(b => b.mine);
  const autres = infos.branches.filter(b => !b.mine);
  const courante = infos.branches.find(b => b.id === branche) ?? null;

  const creer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom?.trim()) return;
    if (await onCreer(nom.trim())) setNom(null);
  };

  const aide = courante
    ? (courante.mine ? t('helpMine') : t('helpOther', { name: courante.owner.name || courante.owner.email || '?' }))
    : (lectureSeule ? (infos.canCreateBranch ? t('helpOfficialReadOnly') : t('helpReadOnly')) : null);

  return (
    <div
      id="selecteur-branche"
      data-branche={branche ?? ''}
      data-lecture-seule={lectureSeule ? 'oui' : 'non'}
      className="flex-none border-b border-gray-200 bg-white px-4 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 print:hidden"
    >
      <div className="flex flex-wrap items-center gap-2">
        <GitBranch className="h-4 w-4 text-purple-600 dark:text-purple-400" aria-hidden />
        {infos.projectTitle && (
          <span className="text-gray-500 dark:text-gray-400">{t('project', { title: infos.projectTitle })}</span>
        )}
        <label htmlFor="choix-branche" className="sr-only">{t('version')}</label>
        <select
          id="choix-branche"
          value={branche ?? ''}
          disabled={occupe}
          onChange={(e) => {
            setConfirmer(false);
            setDemande(false);
            onChoisir(e.target.value ? Number(e.target.value) : null);
          }}
          className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">{t('official')}</option>
          {miennes.length > 0 && (
            <optgroup label={t('mine')}>
              {miennes.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </optgroup>
          )}
          {autres.length > 0 && (
            <optgroup label={t('others')}>
              {autres.map(b => (
                <option key={b.id} value={b.id}>{t('ofPerson', { name: b.name, person: b.owner.name || b.owner.email || '?' })}</option>
              ))}
            </optgroup>
          )}
        </select>
        {lectureSeule && (
          <span id="badge-lecture-seule" className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
            <Lock className="h-3 w-3" aria-hidden /> {t('readOnly')}
          </span>
        )}
        {courante && (
          <span id="changements-branche" className="text-xs text-gray-500 dark:text-gray-400">
            {t('changes', { count: courante.changes })}
          </span>
        )}

        <div className="ml-auto flex items-center gap-2">
          {courante && infos.projectId && courante.openMergeRequest && (
            <Link
              id="lien-demande-fusion"
              href={`/profdashboard?tab=projets&projet=${infos.projectId}&demande=${courante.openMergeRequest}`}
              className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 hover:bg-green-200 dark:bg-green-900/40 dark:text-green-200"
            >
              <GitPullRequest className="h-3 w-3" aria-hidden /> {t('openRequest', { id: courante.openMergeRequest })}
            </Link>
          )}
          {courante?.mine && !courante.openMergeRequest && !demande && (
            <button
              id="btn-demander-fusion"
              type="button"
              disabled={occupe}
              onClick={async () => { if (await onPreparerFusion()) setDemande(true); }}
              className="inline-flex items-center gap-1 rounded-md bg-purple-600 px-2 py-1 text-xs font-medium text-white hover:bg-purple-700 disabled:opacity-50"
            >
              <GitPullRequest className="h-3 w-3" aria-hidden /> {t('requestMerge')}
            </button>
          )}
          {infos.canCreateBranch && nom === null && (
            <button
              id="btn-nouvelle-branche"
              type="button"
              disabled={occupe}
              onClick={() => setNom('')}
              className="inline-flex items-center gap-1 rounded-md border border-purple-300 px-2 py-1 text-xs font-medium text-purple-700 hover:bg-purple-50 disabled:opacity-50 dark:border-purple-700 dark:text-purple-300 dark:hover:bg-purple-900/40"
            >
              <Plus className="h-3 w-3" aria-hidden /> {t('new')}
            </button>
          )}
          {nom !== null && (
            <form onSubmit={creer} className="flex items-center gap-1">
              <input
                id="nom-branche"
                autoFocus
                value={nom}
                maxLength={80}
                onChange={(e) => setNom(e.target.value)}
                placeholder={t('namePlaceholder')}
                className="w-48 rounded-md border border-gray-300 px-2 py-1 text-xs dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
              />
              <button id="btn-creer-branche" type="submit" disabled={occupe || !nom.trim()}
                className="rounded-md bg-purple-600 px-2 py-1 text-xs font-medium text-white hover:bg-purple-700 disabled:opacity-50">
                {t('create')}
              </button>
              <button type="button" onClick={() => setNom(null)}
                className="rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700">
                {t('cancel')}
              </button>
            </form>
          )}
          {courante?.mine && (
            confirmer ? (
              <span className="flex items-center gap-1 text-xs">
                <span className="text-red-700 dark:text-red-300">{t('deleteConfirm')}</span>
                <button id="btn-confirmer-suppression-branche" type="button" disabled={occupe}
                  onClick={() => { setConfirmer(false); void onSupprimer(courante); }}
                  className="rounded-md bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700 disabled:opacity-50">
                  {t('delete')}
                </button>
                <button type="button" onClick={() => setConfirmer(false)}
                  className="rounded-md px-2 py-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700">
                  {t('cancel')}
                </button>
              </span>
            ) : (
              <button id="btn-supprimer-branche" type="button" disabled={occupe} onClick={() => setConfirmer(true)}
                title={t('delete')}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-900/30">
                <Trash2 className="h-3 w-3" aria-hidden /> {t('delete')}
              </button>
            )
          )}
        </div>
      </div>
      {aide && <p id="aide-branche" className="mt-1 text-xs text-gray-500 dark:text-gray-400">{aide}</p>}
      {demande && courante && infos.projectId && (
        <div className="mt-2 max-w-xl">
          <NouvelleDemande
            projectId={infos.projectId}
            branchId={courante.id}
            nomBranche={courante.name}
            onAnnuler={() => setDemande(false)}
            onOuverte={() => { setDemande(false); onFusionDemandee(); }}
          />
        </div>
      )}
    </div>
  );
}
