/**
 * Chaque élément du cours a un identifiant, et un seul élément le porte. L'enregistrement élément par élément en
 * dépend : deux blocs avec le même identifiant écriraient dans le même nœud.
 *
 * Un doublon naît quand ProseMirror coupe un bloc en deux (Entrée au milieu d'une notion), ou quand on colle du HTML
 * venu d'ailleurs. Le premier bloc du document garde l'identifiant, l'autre en reçoit un nouveau : il sera créé
 * comme un élément neuf.
 */

import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { ELEMENTS, nouvelId } from './niveaux';

export const idsUniquesKey = new PluginKey('idsUniques');

const estElement = (nom: string) => (ELEMENTS as readonly string[]).includes(nom);

export const IdsUniques = Extension.create({
  name: 'idsUniques',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: idsUniquesKey,
        appendTransaction: (transactions, _avant, etat) => {
          if (!transactions.some(tr => tr.docChanged)) return null;
          const vus = new Set<string>();
          const tr = etat.tr;
          etat.doc.descendants((noeud, pos) => {
            if (!estElement(noeud.type.name)) return true;
            const id = noeud.attrs.id as string | null;
            if (!id || vus.has(id)) {
              const neuf = nouvelId(noeud.type.name);
              tr.setNodeMarkup(pos, undefined, { ...noeud.attrs, id: neuf });
              vus.add(neuf);
            } else {
              vus.add(id);
            }
            return true;
          });
          return tr.docChanged ? tr.setMeta('addToHistory', false) : null;
        },
      }),
    ];
  },
});
