'use client';

import React, { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Eye, GitCompare, History, Loader2, Minus, Pencil, Plus, RotateCcw, Send, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { VersionsService, type Changement, type VersionCours } from '@/lib/services/VersionsService';
import { depuisAncienFormat } from '@/utils/arbreEditeur';
import ConfirmModal from '../ui/ConfirmModal';
import PdfPreview from './PdfPreview';
import type { Publication } from './usePublication';

const ICONES = { ADDED: Plus, REMOVED: Minus, MODIFIED: Pencil } as const;
const COULEURS = {
  ADDED: 'text-green-600 bg-green-50 dark:bg-green-900/30',
  REMOVED: 'text-red-600 bg-red-50 dark:bg-red-900/30',
  MODIFIED: 'text-amber-600 bg-amber-50 dark:bg-amber-900/30',
} as const;

/** Liste de changements entre deux états du cours. Un clic mène à l'élément, s'il est dans le brouillon. */
export function ListeChangements({ changements, onAllerA, max }: {
  changements: Changement[];
  onAllerA?: (id: string) => void;
  max?: number;
}) {
  const t = useTranslations('editor.history');
  const montres = max ? changements.slice(0, max) : changements;
  return (
    <ul className="space-y-1" data-changements>
      {montres.map(c => {
        const Icone = ICONES[c.change];
        const cliquable = !!onAllerA && c.change !== 'REMOVED' && c.type !== 'COURS';
        return (
          <li key={`${c.id}-${c.change}`} data-changement={c.change}>
            <button
              type="button"
              disabled={!cliquable}
              onClick={() => cliquable && onAllerA!(c.id)}
              className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs ${cliquable ? 'hover:bg-gray-50 dark:hover:bg-gray-700' : 'cursor-default'}`}
              title={t(`changes.${c.change}`)}
            >
              <span className={`flex h-5 w-5 flex-none items-center justify-center rounded ${COULEURS[c.change]}`}>
                <Icone size={12} />
              </span>
              <span className="flex-none text-[10px] uppercase tracking-wide text-gray-400">{t(`types.${c.type}`)}</span>
              <span className={`truncate text-gray-700 dark:text-gray-200 ${c.change === 'REMOVED' ? 'line-through' : ''}`}>
                {c.type === 'COURS' ? t('courseInfo') : c.title || t('untitled')}
              </span>
            </button>
          </li>
        );
      })}
      {max && changements.length > max && (
        <li className="px-1.5 text-xs text-gray-500">{t('andMore', { count: changements.length - max })}</li>
      )}
    </ul>
  );
}

/**
 * Historique du cours : ce que la prochaine publication changera, et les versions publiées. Une version peut être
 * lue, comparée à la précédente, ou remise dans le brouillon.
 */
export default function HistoriquePanel({ courseId, publication, estAuteur, onClose, onPublier, onRestaurer, onAllerA }: {
  courseId: number;
  publication: Publication;
  /** Seul l'auteur publie. */
  estAuteur: boolean;
  onClose: () => void;
  onPublier: () => void;
  /** Remet une version dans le brouillon (par la synchro de l'éditeur). */
  onRestaurer: (numero: number) => Promise<void>;
  onAllerA: (id: string) => void;
}) {
  const t = useTranslations('editor.history');
  const locale = useLocale();
  const { etat, versions, enLigne, changements, suivre } = publication;
  const [ouverte, setOuverte] = useState<number | null>(null);
  const [diffs, setDiffs] = useState<Record<number, Changement[] | 'erreur'>>({});
  const [apercu, setApercu] = useState<{ version: VersionCours; contenu: unknown } | null>(null);
  const [aRestaurer, setARestaurer] = useState<VersionCours | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);

  // Tant que le panneau est ouvert, la liste des changements suit le brouillon
  useEffect(() => {
    suivre(true);
    return () => suivre(false);
  }, [suivre]);

  const date = (iso?: string) => iso
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : '';

  const voirChangements = async (v: VersionCours) => {
    if (ouverte === v.number) {
      setOuverte(null);
      return;
    }
    setOuverte(v.number);
    if (diffs[v.number] || v.number === 1) return;
    try {
      const liste = (await VersionsService.comparer(courseId, v.number - 1, v.number)).data ?? [];
      setDiffs(d => ({ ...d, [v.number]: liste }));
    } catch {
      setDiffs(d => ({ ...d, [v.number]: 'erreur' }));
    }
  };

  const voir = async (v: VersionCours) => {
    setEnCours(`voir-${v.number}`);
    try {
      const cours = (await VersionsService.version(courseId, v.number)).data;
      setApercu({ version: v, contenu: depuisAncienFormat(cours?.content as never) });
    } catch {
      toast.error(t('loadError'));
    } finally {
      setEnCours(null);
    }
  };

  const restaurer = async (v: VersionCours) => {
    setARestaurer(null);
    setEnCours(`restaurer-${v.number}`);
    try {
      await onRestaurer(v.number);
      toast.success(t('restored', { number: v.number }));
    } catch (e) {
      toast.error(`${t('restoreError')} : ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setEnCours(null);
    }
  };

  return (
    <div id="panneau-historique" className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-gray-200 p-4 dark:border-gray-700">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
          <History size={16} className="text-teal-600" /> {t('title')}
        </h2>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" aria-label={t('close')}>
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Le brouillon, par rapport à ce que lisent les étudiants */}
        <section id="historique-brouillon" data-etat={etat}
          className="rounded-lg border border-gray-200 p-3 dark:border-gray-700">
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">{t('draft')}</h3>
          {etat === 'inconnu' ? (
            <p className="flex items-center gap-2 text-xs text-gray-500"><Loader2 size={12} className="animate-spin" /> {t('loading')}</p>
          ) : (
            <>
              <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                {etat === 'jamais' && t('neverPublished')}
                {etat === 'retire' && t('unpublished')}
                {etat === 'aJour' && t('upToDate', { number: enLigne?.number ?? 0 })}
                {etat === 'aPublier' && (changements.length > 0
                  ? t('pending', { count: changements.length, number: enLigne?.number ?? 0 })
                  : t('pendingSoon', { number: enLigne?.number ?? 0 }))}
              </p>
              {etat === 'aPublier' && (
                <div className="mt-2 max-h-72 overflow-y-auto">
                  <ListeChangements changements={changements} onAllerA={onAllerA} />
                </div>
              )}
              {estAuteur && etat !== 'aJour' && (
                <button
                  id="historique-publier"
                  onClick={onPublier}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-purple-700"
                >
                  <Send size={12} /> {etat === 'aPublier' ? t('publishChanges') : t('publish')}
                </button>
              )}
              {!estAuteur && etat !== 'aJour' && <p className="mt-2 text-[11px] text-gray-500">{t('authorPublishes')}</p>}
            </>
          )}
        </section>

        {/* Versions publiées */}
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{t('versions')}</h3>
          {versions.length === 0 && etat !== 'inconnu' && <p className="text-xs text-gray-500">{t('noVersion')}</p>}
          <ol className="space-y-2">
            {versions.map(v => {
              const diff = diffs[v.number];
              return (
                <li key={v.number} data-version={v.number}
                  className="rounded-lg border border-gray-200 p-3 dark:border-gray-700">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-gray-900 dark:text-white">{t('version', { number: v.number })}</span>
                    {v.current && (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-700 dark:bg-green-900/40 dark:text-green-300">
                        {t('online')}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {date(v.publishedAt)}{v.publishedBy?.name ? ` · ${t('by', { name: v.publishedBy.name })}` : ''}
                  </p>
                  {v.title && <p className="mt-0.5 truncate text-xs text-gray-600 dark:text-gray-300" title={v.title}>{v.title}</p>}
                  <div className="mt-2 flex flex-wrap gap-1">
                    <button data-voir={v.number} onClick={() => voir(v)} disabled={!!enCours}
                      className="inline-flex items-center gap-1 rounded-md bg-gray-50 px-2 py-1 text-xs text-gray-700 hover:bg-gray-100 disabled:opacity-50 dark:bg-gray-700 dark:text-gray-200">
                      {enCours === `voir-${v.number}` ? <Loader2 size={12} className="animate-spin" /> : <Eye size={12} />} {t('view')}
                    </button>
                    <button data-comparer={v.number} onClick={() => voirChangements(v)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs ${ouverte === v.number ? 'bg-teal-600 text-white' : 'bg-gray-50 text-gray-700 hover:bg-gray-100 dark:bg-gray-700 dark:text-gray-200'}`}>
                      <GitCompare size={12} /> {t('whatChanged')}
                    </button>
                    <button data-restaurer={v.number} onClick={() => setARestaurer(v)} disabled={!!enCours}
                      className="inline-flex items-center gap-1 rounded-md bg-gray-50 px-2 py-1 text-xs text-gray-700 hover:bg-gray-100 disabled:opacity-50 dark:bg-gray-700 dark:text-gray-200">
                      {enCours === `restaurer-${v.number}` ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />} {t('restore')}
                    </button>
                  </div>
                  {ouverte === v.number && (
                    <div className="mt-2 border-t border-gray-100 pt-2 dark:border-gray-700">
                      {v.number === 1 ? <p className="text-xs text-gray-500">{t('firstVersion')}</p>
                        : diff === 'erreur' ? <p className="text-xs text-red-600">{t('loadError')}</p>
                          : !diff ? <Loader2 size={12} className="animate-spin text-gray-400" />
                            : diff.length === 0 ? <p className="text-xs text-gray-500">{t('noChange')}</p>
                              : <ListeChangements changements={diff} />}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {versions.length > 0 && <p className="mt-3 text-[11px] leading-relaxed text-gray-400">{t('elementHint')}</p>}
        </section>
      </div>

      <ConfirmModal
        isOpen={!!aRestaurer}
        onClose={() => setARestaurer(null)}
        onConfirm={() => aRestaurer && restaurer(aRestaurer)}
        title={t('restoreTitle', { number: aRestaurer?.number ?? 0 })}
        message={t('restoreMessage')}
        confirmText={t('restore')}
        type="warning"
      />

      {apercu && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div id="apercu-version" className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-xl dark:bg-gray-800">
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
              <div>
                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{t('version', { number: apercu.version.number })} · {apercu.version.title}</h2>
                <p className="text-xs text-gray-500">{date(apercu.version.publishedAt)}{apercu.version.current ? ` · ${t('online')}` : ''}</p>
              </div>
              <button onClick={() => setApercu(null)} className="text-gray-400 hover:text-gray-600" aria-label={t('close')}>
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <PdfPreview content={apercu.contenu} title={apercu.version.title} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
