'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { History, Loader2, RotateCcw, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import type { JSONContent } from '@tiptap/core';
import { DOMSerializer, Fragment, type Schema } from '@tiptap/pm/model';
import { VersionsService, type Revision } from '@/lib/services/VersionsService';

/**
 * Montre des blocs de texte au format de l'éditeur, avec le schéma de l'éditeur : le rendu est celui du cours. Les
 * nœuds sont construits par ProseMirror, jamais à partir de HTML.
 */
function Texte({ schema, blocs }: { schema: Schema; blocs: JSONContent[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cible = ref.current;
    if (!cible) return;
    try {
      const fragment = Fragment.fromArray(blocs.map(b => schema.nodeFromJSON(b)));
      cible.replaceChildren(DOMSerializer.fromSchema(schema).serializeFragment(fragment));
    } catch (e) {
      console.error('Texte de la révision', e);
      const texte = (n: JSONContent): string => (n.text ?? '') + (n.content ?? []).map(texte).join(' ');
      cible.replaceChildren(document.createTextNode(blocs.map(texte).join('\n')));
    }
  }, [schema, blocs]);
  return (
    <div ref={ref} className="text-sm leading-relaxed text-gray-800 dark:text-gray-200 [&_blockquote]:border-l-4 [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-gray-100 [&_code]:px-1 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_img]:max-w-full [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-gray-100 [&_pre]:p-2 [&_ul]:list-disc [&_ul]:pl-5" />
  );
}

/**
 * Les états enregistrés d'un élément. L'enseignant en lit un et peut le remettre : le texte change, pas ce que
 * l'élément contient.
 */
export default function HistoriqueElement({ courseId, elementId, titre, schema, nombreDeCours, estAuteur, onClose, onRestaurer }: {
  courseId: number;
  elementId: string;
  titre: string;
  schema: Schema;
  /** Nombre de cours qui contiennent l'élément, celui-ci compris. */
  nombreDeCours: number;
  estAuteur: boolean;
  onClose: () => void;
  /** Remet ce texte (par la synchro de l'éditeur). */
  onRestaurer: (version: number) => Promise<void>;
}) {
  const t = useTranslations('editor.history');
  const locale = useLocale();
  const [liste, setListe] = useState<Revision[] | 'erreur' | null>(null);
  const [choisie, setChoisie] = useState<number | null>(null);
  const [textes, setTextes] = useState<Record<number, Revision | 'erreur'>>({});
  const [restauration, setRestauration] = useState(false);

  useEffect(() => {
    let actif = true;
    VersionsService.revisions(courseId, elementId)
      .then(r => {
        if (!actif) return;
        const revisions = r.data ?? [];
        setListe(revisions);
        setChoisie(revisions.find(x => !x.current)?.version ?? revisions[0]?.version ?? null);
      })
      .catch(() => actif && setListe('erreur'));
    return () => {
      actif = false;
    };
  }, [courseId, elementId]);

  useEffect(() => {
    if (choisie === null || textes[choisie]) return;
    let actif = true;
    VersionsService.revision(courseId, elementId, choisie)
      .then(r => actif && setTextes(x => ({ ...x, [choisie]: r.data ?? 'erreur' })))
      .catch(() => actif && setTextes(x => ({ ...x, [choisie]: 'erreur' })));
    return () => {
      actif = false;
    };
  }, [courseId, elementId, choisie, textes]);

  const date = (iso?: string) => iso
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : '';

  const revision = choisie !== null ? textes[choisie] : undefined;
  const actuelle = Array.isArray(liste) && liste.find(r => r.version === choisie)?.current;

  const restaurer = async () => {
    if (choisie === null) return;
    setRestauration(true);
    try {
      await onRestaurer(choisie);
      toast.success(t('elementRestored'));
      onClose();
    } catch (e) {
      toast.error(`${t('restoreError')} : ${e instanceof Error ? e.message : String(e)}`);
      setRestauration(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true"
      aria-labelledby="titre-historique-element">
      <div id="historique-element" className="flex h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-xl dark:bg-gray-800">
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
          <h2 id="titre-historique-element" className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
            <History size={16} className="text-teal-600" /> {t('elementTitle', { title: titre })}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          <ol className="w-60 flex-none space-y-1 overflow-y-auto border-r border-gray-200 p-2 dark:border-gray-700">
            {liste === null && <li className="p-2"><Loader2 size={14} className="animate-spin text-gray-400" /></li>}
            {liste === 'erreur' && <li className="p-2 text-xs text-red-600">{t('loadError')}</li>}
            {Array.isArray(liste) && liste.map(r => (
              <li key={r.version}>
                <button
                  data-revision={r.version}
                  onClick={() => setChoisie(r.version)}
                  className={`w-full rounded-md px-2 py-1.5 text-left ${choisie === r.version ? 'bg-teal-50 ring-1 ring-teal-300 dark:bg-teal-900/30' : 'hover:bg-gray-50 dark:hover:bg-gray-700'}`}
                >
                  <span className="flex items-center justify-between text-xs font-medium text-gray-800 dark:text-gray-100">
                    {t('state', { number: r.version })}
                    {r.current && <span className="rounded-full bg-teal-100 px-1.5 text-[10px] text-teal-700">{t('current')}</span>}
                  </span>
                  <span className="block text-[11px] text-gray-500">{date(r.date)}</span>
                  {r.author?.name && <span className="block truncate text-[11px] text-gray-400">{r.author.name}</span>}
                </button>
              </li>
            ))}
            {Array.isArray(liste) && liste.length === 1 && <li className="p-2 text-[11px] text-gray-500">{t('onlyCurrent')}</li>}
          </ol>

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex-1 overflow-y-auto p-5">
              {revision === undefined && choisie !== null && <Loader2 size={16} className="animate-spin text-gray-400" />}
              {revision === 'erreur' && <p className="text-sm text-red-600">{t('loadError')}</p>}
              {revision && revision !== 'erreur' && (
                <article data-texte-revision={revision.version}>
                  <h3 className="mb-1 text-lg font-semibold text-gray-900 dark:text-white">{revision.title || t('untitled')}</h3>
                  {revision.introduction && <p className="mb-3 text-sm italic text-gray-600 dark:text-gray-300">{revision.introduction}</p>}
                  {revision.content && revision.content.length > 0
                    ? <Texte schema={schema} blocs={revision.content} />
                    : !revision.introduction && <p className="text-sm text-gray-400">{t('noText')}</p>}
                </article>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-gray-200 px-5 py-3 dark:border-gray-700">
              <p className="text-[11px] leading-snug text-gray-500">
                {nombreDeCours > 1 ? (estAuteur ? t('sharedAuthor', { count: nombreDeCours }) : t('sharedCollaborator')) : t('textOnly')}
              </p>
              <button
                id="restaurer-revision"
                onClick={restaurer}
                disabled={!revision || revision === 'erreur' || !!actuelle || restauration}
                className="inline-flex flex-none items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-40"
              >
                {restauration ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />} {t('restoreText')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
