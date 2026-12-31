/**
 * Niveaux du cours dans l'éditeur, du plus haut au plus bas : partie, chapitre, section, paragraphe, notion.
 * Les exercices se placent dans n'importe lequel d'entre eux.
 *
 * Les niveaux sont facultatifs, comme dans le modèle : un élément peut contenir n'importe quel élément d'un niveau
 * plus bas. Une notion peut donc être directement dans un chapitre. Le cours lui-même n'a pas de bloc : son titre
 * est à part, et ses exercices de niveau cours ont leur propre liste.
 *
 * Ce fichier définit les quatre niveaux qui contiennent d'autres éléments. La notion et l'exercice, qui contiennent
 * du texte, sont dans Notion.ts et Exercice.ts.
 */

import { JSONContent, Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import NiveauNodeView from './NiveauNodeView';

/** Noms des blocs, du plus haut au plus bas niveau. */
export const NIVEAUX = ['partie', 'chapitre', 'section', 'paragraphe', 'notion'] as const;
export type Niveau = typeof NIVEAUX[number];

/** Tous les éléments du cours : ceux qui ont un identifiant et s'enregistrent un par un. */
export const ELEMENTS = [...NIVEAUX, 'exercice'] as const;
export type TypeElement = typeof ELEMENTS[number];

/** Types de l'API (CourseTreeResponse) et de l'éditeur. */
export const TYPE_API: Record<TypeElement, string> = {
  partie: 'PARTIE',
  chapitre: 'CHAPITRE',
  section: 'SECTION',
  paragraphe: 'PARAGRAPHE',
  notion: 'NOTION',
  exercice: 'EXERCICE',
};

export const LIBELLES: Record<TypeElement, string> = {
  partie: 'Partie',
  chapitre: 'Chapitre',
  section: 'Section',
  paragraphe: 'Paragraphe',
  notion: 'Notion',
  exercice: 'Exercice',
};

export const COULEURS: Record<TypeElement, string> = {
  partie: '#8B5CF6',
  chapitre: '#10B981',
  section: '#0EA5E9',
  paragraphe: '#F97316',
  notion: '#EF4444',
  exercice: '#6366F1',
};

/** Les niveaux plus bas que celui-ci, du plus proche au plus lointain. */
export const niveauxSous = (niveau: Niveau | 'doc'): Niveau[] =>
  niveau === 'doc' ? [...NIVEAUX] : NIVEAUX.slice(NIVEAUX.indexOf(niveau) + 1);

/**
 * Ce qu'un élément peut contenir. Un élément peut être vide : le serveur en a, et le bouton « ＋ » de son bloc
 * permet de le remplir.
 */
const contenuDe = (niveau: Niveau): string => `(${[...niveauxSous(niveau), 'exercice'].join(' | ')})*`;

/** Contenu du document : les éléments de tout niveau, sans exercice (ceux du cours entier ne sont pas dans le texte). */
export const CONTENU_DOCUMENT = `(${NIVEAUX.join(' | ')})*`;

/** Niveau que l'éditeur met dans un élément neuf. La section est sautée : elle ne sert que dans les gros chapitres. */
export const NIVEAU_SUIVANT: Record<Niveau, Niveau | null> = {
  partie: 'chapitre',
  chapitre: 'paragraphe',
  section: 'paragraphe',
  paragraphe: 'notion',
  notion: null,
};

/**
 * Un élément neuf, en JSON, rempli jusqu'à la notion pour qu'on puisse y écrire tout de suite.
 *
 * @param titre titre de l'élément lui-même ; ceux qu'il contient prennent le nom de leur niveau
 * @param libelle nom d'un niveau dans la langue de la page (français par défaut)
 */
export const elementNeuf = (
  type: TypeElement,
  titre?: string,
  libelle: (niveau: TypeElement) => string = (niveau) => LIBELLES[niveau],
): JSONContent => {
  const suivant = type === 'exercice' ? null : NIVEAU_SUIVANT[type];
  return {
    type,
    attrs: { id: nouvelId(type), title: titre ?? libelle(type) },
    content: suivant ? [elementNeuf(suivant, undefined, libelle)] : [{ type: 'paragraph' }],
  };
};

interface Apparence {
  /** Taille du titre, en pixels. */
  taille: number;
  /** Couleur du titre. */
  titre: string;
  /** Couleur du titre en mode sombre (plus claire, pour rester lisible). */
  titreSombre: string;
}

export const APPARENCES: Record<Exclude<Niveau, 'notion'>, Apparence> = {
  partie: { taille: 40, titre: '#7C3AED', titreSombre: '#A78BFA' },
  chapitre: { taille: 30, titre: '#059669', titreSombre: '#34D399' },
  section: { taille: 27, titre: '#0369A1', titreSombre: '#38BDF8' },
  paragraphe: { taille: 25, titre: '#D97706', titreSombre: '#FBBF24' },
};

/** Identifiant d'un élément pas encore enregistré. Le serveur lui donne ensuite sa clé (« noeud::… »). */
export const nouvelId = (type: string): string => {
  const hasard = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().split('-')[0]
    : Math.random().toString(36).substring(2, 11);
  return `${type}-${Date.now()}-${hasard}`;
};

/** Attributs communs à tous les éléments. */
export const attributsElement = (titreParDefaut: string, avecIntroduction: boolean) => ({
  id: {
    default: null,
    parseHTML: (element: HTMLElement) => element.getAttribute('data-id'),
    renderHTML: (attributes: Record<string, unknown>) => (attributes.id ? { 'data-id': attributes.id } : {}),
  },
  title: {
    default: titreParDefaut,
    parseHTML: (element: HTMLElement) => element.getAttribute('data-title'),
    renderHTML: (attributes: Record<string, unknown>) => ({ 'data-title': attributes.title }),
  },
  number: {
    default: null,
    parseHTML: (element: HTMLElement) => element.getAttribute('data-number'),
    renderHTML: (attributes: Record<string, unknown>) => (attributes.number ? { 'data-number': attributes.number } : {}),
  },
  ...(avecIntroduction ? {
    introduction: {
      default: '',
      parseHTML: (element: HTMLElement) => element.getAttribute('data-introduction'),
      renderHTML: (attributes: Record<string, unknown>) => ({ 'data-introduction': attributes.introduction }),
    },
  } : {}),
});

const creerNiveau = (niveau: Exclude<Niveau, 'notion'>) => Node.create({
  name: niveau,
  group: `block xccm-${niveau}`,
  content: contenuDe(niveau),
  defining: true,

  addAttributes() {
    return attributsElement(LIBELLES[niveau], true);
  },

  parseHTML() {
    return [{ tag: `div[data-type="${niveau}"]` }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': niveau }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(NiveauNodeView);
  },
});

export const Partie = creerNiveau('partie');
export const Chapitre = creerNiveau('chapitre');
export const Section = creerNiveau('section');
export const Paragraphe = creerNiveau('paragraphe');
