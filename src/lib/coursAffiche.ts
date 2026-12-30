/**
 * Le passage de cours affiché à l'écran, pour le chatbot.
 *
 * Le lecteur de cours (components/Course.tsx) l'écrit à chaque étape, l'éditeur (editor/useCoursPourChatbot.ts)
 * quand le curseur bouge ; chacun l'efface quand on le quitte. Le widget du chatbot, présent sur toutes les pages, le
 * lit et l'envoie avec la question.
 */
import { useSyncExternalStore } from 'react';

export interface CoursAffiche {
  /** Le titre du cours. */
  titre: string;
  /** Où en est la personne : « Partie 1 › Chapitre 2 › Paragraphe 3 ». */
  endroit: string;
  /** Le texte affiché à l'écran. */
  texte: string;
  /** Vrai dans l'éditeur : la personne écrit le cours, elle ne le lit pas. */
  edition?: boolean;
}

/** Au-delà, le texte est coupé : le chatbot n'en lit pas plus. */
export const MAX_TEXTE = 6000;

let courant: CoursAffiche | null = null;
const abonnes = new Set<() => void>();

export function afficherCours(cours: CoursAffiche | null) {
  courant = cours && { ...cours, texte: cours.texte.slice(0, MAX_TEXTE) };
  abonnes.forEach(prevenir => prevenir());
}

function abonner(prevenir: () => void) {
  abonnes.add(prevenir);
  return () => { abonnes.delete(prevenir); };
}

/** Le passage affiché, ou null hors du lecteur de cours. */
export function useCoursAffiche(): CoursAffiche | null {
  return useSyncExternalStore(abonner, () => courant, () => null);
}
