/**
 * Verrous d'édition : empêche de modifier un élément (partie, chapitre, paragraphe, notion, exercice) qu'un
 * collaborateur est en train de modifier, et dit quels éléments une modification touche.
 */

import { Plugin, PluginKey, Transaction } from '@tiptap/pm/state';
import { Node as PMNode } from '@tiptap/pm/model';
import { ReplaceAroundStep } from '@tiptap/pm/transform';

export interface ElementLock {
    /** Identifiant employé par l'éditeur du collaborateur. */
    nodeId: string;
    /** Clé de l'élément dans la base : un élément pas encore rechargé a un autre identifiant dans son éditeur. */
    nodeKey?: string;
    userName: string;
    color: string;
    /** Le verrou est ignoré après cette date (ms) : son propriétaire est parti sans le rendre. */
    until: number;
}

const ELEMENTS = ['section', 'chapitre', 'paragraphe', 'notion', 'exercice'];

export const isElement = (node: PMNode | null | undefined): node is PMNode =>
    !!node && ELEMENTS.includes(node.type.name) && !!node.attrs.id;

/**
 * Clés données par le serveur. Deux éditeurs ne nomment pas toujours un élément pareil : celui qui l'a créé garde
 * « notion-1733... » jusqu'au rechargement, et un élément détaché d'un autre cours change d'identifiant.
 */
export const knownKeys = new Map<string, string>();

/** Clé de l'élément, la même pour tous les éditeurs, ou undefined si elle n'est pas encore connue. */
export const elementKey = (id: string): string | undefined =>
    knownKeys.get(id) ?? (/^(noeud|exercice)::/.test(id) ? id.split('@')[0] : undefined);

export const findLock = (locks: ElementLock[], id: string): ElementLock | undefined => {
    const key = elementKey(id);
    return locks.find(lock => lock.until > Date.now()
        && (lock.nodeId === id || (key !== undefined && lock.nodeKey === key)));
};

/** L'élément le plus proche qui contient cette position. */
export const elementAt = (doc: PMNode, pos: number): PMNode | null => {
    const $pos = doc.resolve(pos);
    for (let depth = $pos.depth; depth > 0; depth--) {
        if (isElement($pos.node(depth))) return $pos.node(depth);
    }
    return null;
};

/**
 * Identifiants des éléments modifiés. « structural » : un élément a été ajouté, retiré ou déplacé, et le changement
 * est alors celui de son parent. Modifier le titre d'un chapitre ne touche pas ses notions.
 */
export const touchedElements = (tr: Transaction): { ids: Set<string>; structural: boolean } => {
    const ids = new Set<string>();
    let structural = false;

    tr.steps.forEach((step, i) => {
        const doc = tr.docs[i];
        const { from, to, pos } = step as unknown as { from?: number; to?: number; pos?: number };

        // Titre ou introduction : seules les bornes du nœud sont remplacées
        const changed = pos ?? (step instanceof ReplaceAroundStep && step.gapFrom === step.from + 1 ? from : undefined);
        const node = changed === undefined ? null : doc.nodeAt(changed);
        if (isElement(node)) {
            ids.add(node.attrs.id);
            return;
        }
        const start = from ?? pos;
        if (start === undefined) return;
        const end = to ?? start;

        const around = elementAt(doc, start);
        if (around) ids.add(around.attrs.id);
        doc.nodesBetween(start, end, (child, childPos) => {
            const childEnd = childPos + child.nodeSize - 1;
            if (isElement(child) && ((childPos >= start && childPos < end) || (childEnd >= start && childEnd < end))) {
                ids.add(child.attrs.id);
                structural = true;
            }
        });
        (step as unknown as { slice?: { content: PMNode['content'] } }).slice?.content.descendants((child) => {
            if (isElement(child)) structural = true;
        });
    });
    return { ids, structural };
};

export const elementLocksKey = new PluginKey('elementLocks');

/**
 * Refuse une modification locale d'un élément verrouillé par un collaborateur.
 *
 * @param getLocks verrous des autres
 * @param onRefused appelé avec le verrou en cause
 */
export const elementLocksPlugin = (getLocks: () => ElementLock[], onRefused: (lock: ElementLock) => void) =>
    new Plugin({
        key: elementLocksKey,
        filterTransaction: (tr) => {
            const locks = getLocks();
            if (!tr.docChanged || tr.getMeta('isRemote') || locks.length === 0) return true;
            for (const id of touchedElements(tr).ids) {
                const lock = findLock(locks, id);
                if (lock) {
                    onRefused(lock);
                    return false;
                }
            }
            return true;
        },
    });
