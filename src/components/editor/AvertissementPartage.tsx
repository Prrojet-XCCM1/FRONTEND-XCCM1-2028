'use client';

import React from 'react';
import { Copy, Share2 } from 'lucide-react';
import type { ChoixPartage, Partage } from './SynchroCours';

/**
 * Avant de changer un élément que d'autres cours contiennent. L'auteur choisit : le changer partout, ou donner à ce
 * cours sa propre copie. Un collaborateur ne change que ce cours : il est seulement prévenu qu'une copie est faite.
 * Il n'y a pas de fermeture sans choix : rien n'est enregistré tant que la question est posée.
 */
export default function AvertissementPartage({ partage, estAuteur, onChoix }: {
  partage: Partage | null;
  estAuteur: boolean;
  onChoix: (choix: ChoixPartage) => void;
}) {
  if (!partage) return null;
  const autres = partage.nombre - 1;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true"
      aria-labelledby="titre-partage">
      <div id="avertissement-partage" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-gray-800">
        <div className="mb-3 flex items-center gap-3">
          <div className="rounded-full bg-amber-100 p-2 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400">
            <Share2 size={20} />
          </div>
          <h2 id="titre-partage" className="text-base font-semibold text-gray-900 dark:text-white">
            {estAuteur ? `Utilisé dans ${partage.nombre} de vos cours` : 'Élément partagé'}
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          {estAuteur
            ? <>« {partage.titre} » est aussi dans {autres === 1 ? 'un autre de vos cours' : `${autres} autres de vos cours`}.
              Vos changements, ici et dans ce qu&apos;il contient, s&apos;y verront aussi. Vous pouvez plutôt donner à ce
              cours sa propre copie : les autres cours ne changeront pas.</>
            : <>« {partage.titre} » est aussi dans {autres === 1 ? 'un autre cours' : `${autres} autres cours`} de
              l&apos;auteur. Vos changements ne touchent que ce cours : il reçoit sa propre copie de l&apos;élément.</>}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {estAuteur ? (
            <>
              <button
                data-choix="detacher"
                onClick={() => onChoix('detacher')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
              >
                <Copy size={14} /> Copie pour ce cours
              </button>
              <button
                data-choix="partout"
                onClick={() => onChoix('partout')}
                className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700"
              >
                Modifier dans les {partage.nombre} cours
              </button>
            </>
          ) : (
            <button
              data-choix="detacher"
              onClick={() => onChoix('detacher')}
              className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700"
            >
              Compris
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
