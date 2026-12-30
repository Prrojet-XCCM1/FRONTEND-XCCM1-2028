/**
 * Les tableaux du cours. L'éditeur n'a pas de tableau : il les garde dans un bloc de code de langage « tableau »,
 * une rangée par ligne, les cellules séparées par « | », la ligne « --- » après les entêtes. Même lecture que le
 * backend (ConvertisseurBlocs.lireTableau) : « \| », « \\ » et « \n » sont un « | », un « \ » et un retour à la ligne
 * dans une cellule.
 */

import type { JSONContent } from '@tiptap/core';

export const LANGAGE_TABLEAU = 'tableau';
const FIN_ENTETES = '---';

export interface Tableau {
    entetes: string[] | null;
    lignes: string[][];
}

const lireRangee = (rangee: string): string[] => {
    const cellules: string[] = [];
    let cellule = '';
    for (let i = 0; i < rangee.length; i++) {
        const c = rangee[i];
        if (c === '\\' && i + 1 < rangee.length) {
            const suivant = rangee[++i];
            cellule += suivant === 'n' ? '\n' : suivant;
        } else if (c === '|') {
            cellules.push(cellule.trim());
            cellule = '';
        } else {
            cellule += c;
        }
    }
    cellules.push(cellule.trim());
    return cellules;
};

/** Le tableau écrit dans ce texte, ou null s'il n'y en a pas encore un. */
export const lireTableau = (valeur: string): Tableau | null => {
    if (!valeur || !valeur.trim()) return null;
    let lignes = valeur.split('\n');
    let entetes: string[] | null = null;
    if (lignes.length > 1 && lignes[1].trim() === FIN_ENTETES) {
        entetes = lireRangee(lignes[0]);
        lignes = lignes.slice(2);
    }
    lignes = lignes.filter(l => l.trim() !== '');
    if (lignes.length === 0 && !entetes) return null;
    return { entetes, lignes: lignes.map(lireRangee) };
};

/** Le texte d'un bloc de code de l'éditeur. */
export const texteDuBloc = (node: JSONContent | undefined): string =>
    (node?.content ?? []).map(c => c?.text ?? '').join('');

/** Le tableau de ce nœud de l'éditeur, s'il en est un. */
export const tableauDuNoeud = (node: JSONContent | undefined): Tableau | null =>
    node?.type === 'codeBlock' && node.attrs?.language === LANGAGE_TABLEAU ? lireTableau(texteDuBloc(node)) : null;

/** Le nombre de colonnes du tableau : la rangée la plus longue. */
export const nombreDeColonnes = (t: Tableau): number =>
    Math.max(t.entetes?.length ?? 0, ...t.lignes.map(l => l.length), 1);
