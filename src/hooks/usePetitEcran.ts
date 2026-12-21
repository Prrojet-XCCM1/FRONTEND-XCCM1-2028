import { useSyncExternalStore } from 'react';

const REQUETE = '(max-width: 1023px)';

function abonner(prevenir: () => void) {
  const m = window.matchMedia(REQUETE);
  m.addEventListener('change', prevenir);
  return () => m.removeEventListener('change', prevenir);
}

/**
 * Vrai sous 1024 px de large (téléphone, petite tablette), là où Tailwind n'applique pas encore « lg: ».
 * Faux pendant le rendu côté serveur, qui ne connaît pas l'écran.
 */
export function usePetitEcran(): boolean {
  return useSyncExternalStore(abonner, () => window.matchMedia(REQUETE).matches, () => false);
}

/** Même règle, lue à l'instant, pour le code qui tourne hors du rendu (après un chargement, par exemple). */
export function estPetitEcran(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(REQUETE).matches;
}
