/**
 * Passages entre l'arbre du cours (API par élément), le document de l'éditeur, et l'ancien format à quatre niveaux.
 *
 * L'ancien format est celui du cours entier en un seul JSON : « section » y désigne la partie, il n'a pas de vraie
 * section, et chaque niveau doit être présent. Il sert encore quand le serveur garde les cours dans PostgreSQL, pour
 * le contenu produit par le générateur IA et pour Moodle.
 */

import type { JSONContent } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { CourseTree, TreeElement, TreeElementType } from '@/lib/services/CourseTreeService';
import { ELEMENTS, NIVEAUX, Niveau, TYPE_API, TypeElement } from '@/extensions/niveaux';

const TYPE_EDITEUR = Object.fromEntries(Object.entries(TYPE_API).map(([editeur, api]) => [api, editeur])) as
    Record<TreeElementType, TypeElement>;

export const estElement = (noeud: JSONContent | null | undefined): boolean =>
    !!noeud?.type && (ELEMENTS as readonly string[]).includes(noeud.type);

/** Texte d'un élément : ce qu'il contient d'autre que des éléments. */
export const blocsDe = (noeud: JSONContent): JSONContent[] => (noeud.content ?? []).filter(enfant => !estElement(enfant));

const paragrapheVide = (): JSONContent => ({ type: 'paragraph' });

/** Un élément de l'API dans l'éditeur. */
const versEditeur = (element: TreeElement): JSONContent => {
    const type = TYPE_EDITEUR[element.type];
    const attrs: Record<string, unknown> = { id: element.id, title: element.title ?? '' };
    const enfants = (element.children ?? []).map(versEditeur);
    if (type === 'notion' || type === 'exercice') {
        // Une notion et un exercice ont toujours au moins un paragraphe, sinon on ne peut pas y écrire
        const texte = element.content?.length ? element.content : [paragrapheVide()];
        return { type, attrs, content: [...texte, ...(type === 'notion' ? enfants : [])] };
    }
    attrs.introduction = element.introduction ?? '';
    return { type, attrs, content: enfants };
};

/** Le document de l'éditeur pour ce cours. Les exercices du cours entier n'y sont pas : ils ont leur liste. */
export const arbreVersDocument = (cours: CourseTree): JSONContent => ({
    type: 'doc',
    content: cours.elements.filter(e => !e.courseLevel).map(versEditeur),
});

// ---------------------------------------------------------------------------------------------------------------
// Ancien format
// ---------------------------------------------------------------------------------------------------------------

const ANCIENS = ['section', 'chapitre', 'paragraphe', 'notion'] as const;
const RANG_ANCIEN: Record<string, number> = { partie: 0, chapitre: 1, paragraphe: 2, notion: 3 };

/** Éléments ajoutés sans titre pour respecter les quatre niveaux : ils ne sont pas à montrer. */
const estRemplissage = (noeud: JSONContent) => {
    const id = String(noeud.attrs?.id ?? '');
    return (id.startsWith('absent-') || id.startsWith('contenu-')) && !String(noeud.attrs?.title ?? '').trim();
};

/** Identifiant donné par l'ancien serveur, sans les repères qui y cachaient les niveaux manquants. */
const sansRepere = (id: unknown) => (typeof id === 'string' ? id.split('@')[0] : id);

/**
 * L'ancien format dans l'éditeur : « section » devient « partie » (sauf dans un chapitre, où c'est la vraie section),
 * et les niveaux ajoutés pour la forme disparaissent.
 *
 * @param garderRemplissage vrai pour garder les quatre niveaux : les pages de lecture en dépendent encore
 */
export const depuisAncienFormat = (document: JSONContent | string | null | undefined, garderRemplissage = false)
    : JSONContent | string => {
    if (!document || typeof document === 'string') return document ?? '';
    /** @param parent type ancien du parent : une « section » dans un chapitre est la vraie section, ailleurs une partie */
    const convertir = (noeuds: JSONContent[] | undefined, parent?: string): JSONContent[] => (noeuds ?? []).flatMap(noeud => {
        if (!estElement(noeud) && noeud.type !== 'section') return [noeud];
        if (!garderRemplissage && estRemplissage(noeud)) return convertir(noeud.content, noeud.type);
        return [{
            ...noeud,
            type: noeud.type === 'section' && parent !== 'chapitre' ? 'partie' : noeud.type,
            attrs: { ...noeud.attrs, id: sansRepere(noeud.attrs?.id) },
            content: convertir(noeud.content, noeud.type),
        }];
    });
    return { ...document, content: convertir(document.content) };
};

/**
 * Le document de l'éditeur dans l'ancien format. La partie s'appelle « section » ; une vraie section reste une
 * « section », dans son chapitre (le serveur la lit ainsi). Un niveau sauté est remplacé par un élément sans titre,
 * et les exercices d'une notion passent juste après elle.
 */
export const versAncienFormat = (document: JSONContent): JSONContent => {
    /** @param rang rang ancien du parent : -1 pour le document */
    const enfants = (noeuds: JSONContent[], rang: number): JSONContent[] => {
        const resultat: JSONContent[] = [];
        let groupe: JSONContent[] = [];
        const vider = () => {
            if (groupe.length === 0) return;
            const premier = String(groupe[0].attrs?.id ?? Date.now());
            resultat.push({
                type: ANCIENS[rang + 1],
                attrs: { id: `absent-${premier}`, title: '', ...(rang + 1 < 3 ? { introduction: '' } : {}) },
                content: enfants(groupe, rang + 1),
            });
            groupe = [];
        };
        for (const noeud of noeuds) {
            if (!estElement(noeud)) {
                resultat.push(noeud);
            } else if (noeud.type === 'section') {
                // Entre le chapitre et le paragraphe : gardée dans un chapitre, sinon dans un chapitre sans titre
                if (rang === RANG_ANCIEN.chapitre) {
                    vider();
                    resultat.push({ ...noeud, content: enfants(noeud.content ?? [], rang) });
                } else groupe.push(noeud);
            } else if (noeud.type === 'exercice') {
                if (rang < 0) groupe.push(noeud);
                else {
                    vider();
                    resultat.push(noeud);
                }
            } else if (RANG_ANCIEN[noeud.type!] === rang + 1) {
                vider();
                resultat.push(...element(noeud));
            } else {
                groupe.push(noeud);
            }
        }
        vider();
        return resultat;
    };
    const element = (noeud: JSONContent): JSONContent[] => {
        const rang = RANG_ANCIEN[noeud.type!];
        const type = ANCIENS[rang];
        if (noeud.type === 'notion') {
            const exercices = (noeud.content ?? []).filter(e => e.type === 'exercice');
            return [{ ...noeud, type, content: blocsDe(noeud) }, ...exercices];
        }
        return [{ ...noeud, type, content: enfants(noeud.content ?? [], rang) }];
    };
    return { ...document, content: enfants(document.content ?? [], -1) };
};

/** Le document sans le niveau Section : son contenu remonte à sa place. Pour les pages qui ne montrent que quatre niveaux. */
export const sansSections = <T extends JSONContent | string>(document: T): T => {
    if (!document || typeof document === 'string') return document;
    const aplatir = (noeuds: JSONContent[] | undefined): JSONContent[] => (noeuds ?? []).flatMap(noeud =>
        noeud.type === 'section' ? aplatir(noeud.content) : [{ ...noeud, ...(noeud.content ? { content: aplatir(noeud.content) } : {}) }]);
    return { ...(document as JSONContent), content: aplatir((document as JSONContent).content) } as T;
};

/** Le type de l'éditeur pour un type de l'API (« CHAPITRE » → « chapitre »). */
export const typeEditeur = (typeApi: string): TypeElement | null => TYPE_EDITEUR[typeApi as TreeElementType] ?? null;

/**
 * Où mettre un élément de ce niveau, déposé (ou ajouté) à cette position du document : dans l'élément le plus proche
 * qui peut le contenir, juste après l'endroit visé ; sinon à la racine du cours.
 *
 * @return parentId null pour la racine ; beforeId null pour la fin du parent
 */
export const placeDepot = (doc: PMNode, pos: number, niveau: Niveau): { parentId: string | null; beforeId: string | null } => {
    const $pos = doc.resolve(Math.max(0, Math.min(pos, doc.content.size)));
    const rang = NIVEAUX.indexOf(niveau);
    for (let d = $pos.depth; d >= 0; d--) {
        const parent = $pos.node(d);
        const nom = parent.type.name;
        const accepte = d === 0 || ((NIVEAUX as readonly string[]).includes(nom) && NIVEAUX.indexOf(nom as Niveau) < rang);
        if (!accepte) continue;
        // Le premier élément qui suit l'endroit visé, parmi les enfants de ce parent
        let beforeId: string | null = null;
        for (let i = $pos.indexAfter(d); i < parent.childCount && beforeId === null; i++) {
            const enfant = parent.child(i);
            if ((ELEMENTS as readonly string[]).includes(enfant.type.name)) beforeId = enfant.attrs.id;
        }
        return { parentId: d === 0 ? null : parent.attrs.id, beforeId };
    }
    return { parentId: null, beforeId: null };
};
