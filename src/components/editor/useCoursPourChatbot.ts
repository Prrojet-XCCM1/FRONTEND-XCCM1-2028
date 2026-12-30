/**
 * Ce que le chatbot voit du cours ouvert dans l'éditeur : la partie du plan où se trouve le curseur.
 *
 * Le texte d'un cours est dans ses notions et ses exercices ; le chatbot reçoit l'élément qui les contient (le
 * paragraphe, sinon la section, le chapitre ou la partie), avec ses titres. Trop long, il reçoit seulement l'élément
 * du curseur. Sans curseur, le début du cours.
 */
import { useEffect } from 'react';
import type { Editor, JSONContent } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { ELEMENTS, LIBELLES, TypeElement } from '@/extensions/niveaux';
import { extractTextFromContent } from '@/utils/lectureCours';
import { afficherCours, MAX_TEXTE } from '@/lib/coursAffiche';

/** Attente après une frappe ou un déplacement du curseur : le texte n'est relu qu'une fois la main posée. */
const ATTENTE_MS = 600;

const estElement = (noeud: PMNode) => (ELEMENTS as readonly string[]).includes(noeud.type.name);

/** « Chapitre « Les jointures » », ou « Chapitre » sans titre. */
const nomElement = (noeud: PMNode): string => {
  const libelle = LIBELLES[noeud.type.name as TypeElement];
  const titre = String(noeud.attrs.title ?? '').trim();
  return titre ? `${libelle} « ${titre} »` : libelle;
};

/** Le texte d'un élément et de ceux qu'il contient, dans l'ordre, avec leurs titres. S'arrête vers la limite. */
export const texteElement = (element: PMNode): string => {
  const lignes: string[] = [];
  let longueur = 0;
  const ajouter = (ligne: string) => {
    if (!ligne.trim() || longueur > MAX_TEXTE) return;
    lignes.push(ligne.trim());
    longueur += ligne.length;
  };
  const visiter = (noeud: PMNode) => {
    ajouter(nomElement(noeud));
    ajouter(String(noeud.attrs.introduction ?? ''));
    let blocs: JSONContent[] = [];
    const vider = () => {
      if (blocs.length) ajouter(extractTextFromContent(blocs));
      blocs = [];
    };
    noeud.forEach(enfant => {
      if (estElement(enfant)) {
        vider();
        visiter(enfant);
      } else {
        blocs.push(enfant.toJSON());
      }
    });
    vider();
  };
  visiter(element);
  return lignes.join('\n');
};

/** Le texte du début du document, quand le curseur n'est dans aucun élément. */
const texteDocument = (doc: PMNode): string => {
  const morceaux: string[] = [];
  doc.forEach(enfant => {
    if (morceaux.join('\n').length <= MAX_TEXTE) {
      morceaux.push(estElement(enfant) ? texteElement(enfant) : extractTextFromContent([enfant.toJSON()]));
    }
  });
  return morceaux.filter(Boolean).join('\n');
};

/** L'endroit du curseur et le texte autour, pour le chatbot. */
export const passageDuCurseur = (editor: Editor): { endroit: string; texte: string } => {
  const { $from } = editor.state.selection;
  const ancetres: PMNode[] = [];
  for (let profondeur = 1; profondeur <= $from.depth; profondeur++) {
    const noeud = $from.node(profondeur);
    if (estElement(noeud)) ancetres.push(noeud);
  }
  if (!ancetres.length) return { endroit: '', texte: texteDocument(editor.state.doc) };

  const curseur = ancetres[ancetres.length - 1];
  // Le plus bas des éléments qui ne sont ni une notion ni un exercice, sinon celui du curseur
  const conteneur = [...ancetres].reverse().find(n => n.type.name !== 'notion' && n.type.name !== 'exercice') ?? curseur;
  let texte = texteElement(conteneur);
  if (texte.length > MAX_TEXTE && conteneur !== curseur) texte = texteElement(curseur);
  return { endroit: ancetres.map(nomElement).join(' › '), texte };
};

/** Tant que l'éditeur est ouvert, le chatbot voit la partie du cours où se trouve le curseur. */
export function useCoursPourChatbot(editor: Editor | null, titreCours: string) {
  useEffect(() => {
    if (!editor) return;
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    const publier = () => {
      if (editor.isDestroyed) return;
      const { endroit, texte } = passageDuCurseur(editor);
      afficherCours({ titre: titreCours, endroit, texte, edition: true });
    };
    const plusTard = () => {
      clearTimeout(minuterie);
      minuterie = setTimeout(publier, ATTENTE_MS);
    };
    publier();
    editor.on('selectionUpdate', plusTard);
    editor.on('update', plusTard);
    return () => {
      clearTimeout(minuterie);
      editor.off('selectionUpdate', plusTard);
      editor.off('update', plusTard);
      afficherCours(null);
    };
  }, [editor, titreCours]);
}
