/**
 * Enregistre le cours élément par élément.
 *
 * L'éditeur reste un seul document TipTap. Ce module garde le dernier état connu du serveur (titre, introduction,
 * texte, parent, ordre et version de chaque élément), compare le document à cet état, et n'envoie que ce qui a
 * changé, dans cet ordre :
 *  1. les éléments neufs (POST), qui reçoivent alors leur clé « noeud::… » ;
 *  2. les déplacements (POST …/move), du haut de l'arbre vers le bas ;
 *  3. les éléments retirés (DELETE), seulement le plus haut de chaque branche retirée ;
 *  4. les textes modifiés (PUT), avec la version lue : si l'élément a changé ailleurs depuis, le serveur répond 409.
 *
 * Les autres éditeurs du cours apprennent chaque écriture par le message SAVED du serveur, voir {@link recevoir}.
 */

import type { Editor, JSONContent } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import { ApiError } from '@/lib/core/ApiError';
import { CourseTree, CourseTreeService, TreeElement } from '@/lib/services/CourseTreeService';
import { ELEMENTS, LIBELLES, TYPE_API, TypeElement } from '@/extensions/niveaux';
import { arbreVersDocument, blocsDe } from '@/utils/arbreEditeur';

/** Ce que le serveur a, pour un élément. */
interface Connu {
  type: TypeElement;
  parent: string | null;
  enfants: string[];
  version: number;
  courseCount: number;
  titre: string;
  introduction: string;
  /** JSON du texte tel que l'éditeur l'écrit ; vide pour un élément qui ne contient que d'autres éléments. */
  texte: string;
}

/** Un élément tel que le document l'a maintenant. */
interface Lu {
  id: string;
  type: TypeElement;
  parent: string | null;
  enfants: string[];
  titre: string;
  introduction: string;
  texte: string;
  blocs: JSONContent[];
}

export type EtatSynchro = 'enregistre' | 'modifie' | 'enregistrement' | 'erreur';

/** Deux personnes ont changé le même élément. */
export interface Conflit {
  titre: string;
  /** Nom de la personne qui a le verrou (423), ou rien si l'élément a seulement changé (409). */
  verrouPar?: string;
}

export interface Ecouteurs {
  etat: (etat: EtatSynchro) => void;
  /** Vrai : garder la version de cet éditeur ; faux : prendre celle du serveur. */
  conflit: (conflit: Conflit) => Promise<boolean>;
  erreur: (message: string) => void;
}

/** Message SAVED du serveur (AnnoncesCours.java). */
export interface Annonce {
  nodeKey?: string;
  payload?: { authorId?: string; version?: number; structural?: boolean };
}

/** Marque les transactions de ce module : elles ne sont pas des modifications de l'enseignant. */
export const META_SYNCHRO = 'xccm-synchro';

const ATTENTE_MS = 1200;

const estType = (nom: string): nom is TypeElement => (ELEMENTS as readonly string[]).includes(nom);

const avecTexte = (type: TypeElement) => type === 'notion' || type === 'exercice';

const message = (e: unknown) =>
  e instanceof ApiError ? (e.body?.message || e.message) : e instanceof Error ? e.message : String(e);

const statut = (e: unknown) => (e instanceof ApiError ? e.status : 0);

export class SynchroCours {
  private connus = new Map<string, Connu>();
  /** Éléments à la racine du cours, dans l'ordre ; sans les exercices du cours entier. */
  private racines: string[] = [];
  private minuteur: ReturnType<typeof setTimeout> | undefined;
  private enCours: Promise<void> | null = null;
  private encore = false;
  private arrete = false;
  private etatActuel: EtatSynchro = 'enregistre';

  constructor(
    private readonly editor: Editor,
    readonly courseId: number,
    private readonly ecouteurs: Ecouteurs,
    /** Identifiant de la personne connectée : ses propres annonces sont ignorées. */
    private readonly moi?: string,
  ) {
    editor.on('update', this.surModification);
  }

  /** Nombre de cours qui contiennent cet élément, pour l'avertissement avant de modifier un élément partagé. */
  nombreDeCours(id: string): number {
    return this.connus.get(id)?.courseCount ?? 1;
  }

  get etat(): EtatSynchro {
    return this.etatActuel;
  }

  arreter() {
    this.arrete = true;
    clearTimeout(this.minuteur);
    this.editor.off('update', this.surModification);
  }

  /** Met ce cours dans l'éditeur. L'état connu est relu dans le document, pour que rien ne soit renvoyé. */
  charger(cours: CourseTree) {
    this.remplacerDocument(arbreVersDocument(cours));
    this.apprendre(cours);
    this.lire().forEach(lu => {
      const connu = this.connus.get(lu.id);
      if (connu) Object.assign(connu, { titre: lu.titre, introduction: lu.introduction, texte: lu.texte });
    });
    this.changerEtat('enregistre');
  }

  /**
   * Prend ce cours tel que le serveur l'a, sans toucher au document : ce que l'éditeur a de plus est envoyé. Sert
   * pour un cours tout juste créé, que l'enseignant a commencé à écrire avant le premier enregistrement.
   */
  adopter(cours: CourseTree): Promise<boolean> {
    this.apprendre(cours);
    return this.vider();
  }

  /**
   * Enregistre tout de suite ce qui attend : avant de publier, ou de quitter la page.
   *
   * @return faux si un enregistrement a échoué
   */
  async vider(): Promise<boolean> {
    clearTimeout(this.minuteur);
    await this.synchroniser();
    if (this.enCours) await this.enCours;
    return this.etatActuel !== 'erreur';
  }

  /** Une écriture faite ailleurs (autre personne, autre onglet). */
  async recevoir(annonce: Annonce) {
    if (this.arrete) return;
    const { nodeKey: cle, payload = {} } = annonce;
    const deMoi = !!this.moi && payload.authorId === this.moi;
    if (payload.structural) {
      if (deMoi) return;
      await this.vider();
      await this.recharger();
      return;
    }
    const connu = cle ? this.connus.get(cle) : undefined;
    if (!cle || !connu || (payload.version !== undefined && payload.version <= connu.version)) return;
    // Un texte en cours de frappe ici n'est pas écrasé : son enregistrement recevra un 409
    const lu = this.lire().find(l => l.id === cle);
    if (lu && (lu.titre !== connu.titre || lu.introduction !== connu.introduction || lu.texte !== connu.texte)) return;
    try {
      const element = (await CourseTreeService.element(this.courseId, cle)).data;
      if (element) this.prendre(element);
    } catch (e) {
      if (statut(e) === 404) await this.recharger();
    }
  }

  // ---------------------------------------------------------------------------------------------------------------

  private surModification = ({ transaction }: { transaction: { docChanged: boolean; getMeta: (k: string) => unknown } }) => {
    if (this.arrete || !transaction.docChanged || transaction.getMeta(META_SYNCHRO)) return;
    this.changerEtat('modifie');
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => this.synchroniser(), ATTENTE_MS);
  };

  private changerEtat(etat: EtatSynchro) {
    if (etat === this.etatActuel) return;
    this.etatActuel = etat;
    this.ecouteurs.etat(etat);
  }

  private synchroniser(): Promise<void> {
    if (this.enCours) {
      this.encore = true;
      return this.enCours;
    }
    this.enCours = (async () => {
      try {
        do {
          this.encore = false;
          this.changerEtat('enregistrement');
          await this.unPassage();
        } while (this.encore && !this.arrete);
        this.changerEtat(this.differences() ? 'modifie' : 'enregistre');
      } catch (e) {
        console.error('Enregistrement du cours', e);
        this.changerEtat('erreur');
        this.ecouteurs.erreur(message(e));
      } finally {
        this.enCours = null;
      }
    })();
    return this.enCours;
  }

  private differences(): boolean {
    const lus = this.lire();
    if (lus.length !== this.connus.size) return true;
    return lus.some(lu => {
      const c = this.connus.get(lu.id);
      return !c || c.parent !== lu.parent || c.titre !== lu.titre || c.introduction !== lu.introduction
        || c.texte !== lu.texte || c.enfants.join() !== lu.enfants.join();
    }) || this.racines.join() !== this.lire().filter(l => l.parent === null).map(l => l.id).join();
  }

  private async unPassage() {
    // 1. Éléments neufs, parents d'abord
    const cles: Record<string, string> = {};
    for (const lu of this.lire()) {
      if (this.connus.has(lu.id)) continue;
      const parent = lu.parent === null ? null : cles[lu.parent] ?? lu.parent;
      if (parent !== null && !this.connus.has(parent)) continue; // son parent n'a pas pu être créé
      const titre = lu.titre.trim() || LIBELLES[lu.type];
      const reponse = (await CourseTreeService.create(this.courseId, {
        type: TYPE_API[lu.type] as never, title: titre, parentId: parent, beforeId: null,
      })).data!;
      cles[lu.id] = reponse.id;
      this.renommer({ [lu.id]: reponse.id });
      this.apprendre(reponse.course);
      // Le texte de l'élément part à l'étape 4
      Object.assign(this.connus.get(reponse.id)!, { titre, introduction: '', texte: avecTexte(lu.type) ? '-' : '' });
    }

    // 2. Déplacements, du haut vers le bas
    const lus = this.lire();
    const parents: (string | null)[] = [null, ...lus.map(l => l.id)];
    for (const parent of parents) {
      const voulus = parent === null ? lus.filter(l => l.parent === null).map(l => l.id)
        : lus.find(l => l.id === parent)!.enfants;
      const gardes = new Set(voulus);
      for (let i = voulus.length - 1; i >= 0; i--) {
        const id = voulus[i];
        const devant = voulus[i + 1] ?? null;
        const connu = this.connus.get(id);
        if (!connu) continue;
        const actuels = (connu.parent === null ? this.racines : this.connus.get(connu.parent)?.enfants ?? [])
          .filter(x => gardes.has(x));
        const suivant = actuels[actuels.indexOf(id) + 1] ?? null;
        if (connu.parent === parent && suivant === devant) continue;
        this.apprendre((await CourseTreeService.move(this.courseId, id,
          devant ? { beforeId: devant } : { parentId: parent })).data!);
      }
    }

    // 3. Éléments retirés : le plus haut de chaque branche
    const presents = new Set(this.lire().map(l => l.id));
    const retires = [...this.connus.keys()].filter(id => !presents.has(id));
    for (const id of retires) {
      const connu = this.connus.get(id);
      if (!connu || (connu.parent !== null && retires.includes(connu.parent) && this.connus.has(connu.parent))) continue;
      try {
        this.apprendre((await CourseTreeService.remove(this.courseId, id)).data!);
      } catch (e) {
        if (statut(e) !== 404) throw e;
        this.connus.delete(id);
      }
    }

    // 4. Textes
    for (const lu of this.lire()) {
      const connu = this.connus.get(lu.id);
      if (!connu) continue;
      const introChangee = lu.introduction !== connu.introduction;
      const texteChange = avecTexte(lu.type) && lu.texte !== connu.texte;
      if (lu.titre === connu.titre && !introChangee && !texteChange) continue;
      await this.envoyerTexte(lu, connu, introChangee, texteChange);
    }
  }

  private async envoyerTexte(lu: Lu, connu: Connu, introChangee: boolean, texteChange: boolean, version = connu.version) {
    try {
      const reponse = (await CourseTreeService.update(this.courseId, lu.id, {
        version,
        title: lu.titre.trim() || LIBELLES[lu.type],
        ...(introChangee && lu.type !== 'exercice' ? { introduction: lu.introduction } : {}),
        ...(texteChange ? { content: lu.blocs } : {}),
      })).data!;
      const copies = reponse.copies ?? {};
      const cle = copies[lu.id] ?? lu.id;
      if (Object.keys(copies).length > 0) {
        // L'élément était partagé : il a été copié pour ce cours, avec ses parents partagés
        this.renommer(copies);
        this.apprendre((await CourseTreeService.tree(this.courseId)).data!);
      }
      const apres = this.connus.get(cle);
      if (apres) {
        Object.assign(apres, { version: reponse.element.version, titre: lu.titre, introduction: lu.introduction, texte: lu.texte });
      }
    } catch (e) {
      const code = statut(e);
      if (code === 409 || code === 423) {
        const garder = code === 409 && await this.ecouteurs.conflit({ titre: lu.titre || LIBELLES[lu.type] });
        const serveur = (await CourseTreeService.element(this.courseId, lu.id)).data!;
        if (garder) {
          await this.envoyerTexte(lu, connu, true, avecTexte(lu.type), serveur.version);
        } else {
          if (code === 423) this.ecouteurs.erreur(message(e));
          this.prendre(serveur);
        }
      } else if (code === 404) {
        this.ecouteurs.erreur('Cet élément a été retiré du cours entre-temps : le cours est rechargé.');
        await this.recharger();
      } else {
        throw e;
      }
    }
  }

  /** Relit tout le cours depuis le serveur, en gardant le curseur dans le même élément si possible. */
  private async recharger() {
    const cours = (await CourseTreeService.tree(this.courseId)).data;
    if (cours) this.charger(cours);
  }

  /** Remplace le texte d'un élément par celui du serveur, sans toucher à ce qu'il contient. */
  private prendre(element: TreeElement) {
    const trouve = this.trouver(element.id);
    const connu = this.connus.get(element.id);
    if (!trouve || !connu) return;
    const { noeud, pos } = trouve;
    const { state } = this.editor;
    const attrs = { ...noeud.attrs, title: element.title ?? '', ...(connu.type !== 'notion' && connu.type !== 'exercice' ? { introduction: element.introduction ?? '' } : {}) };
    let tr = state.tr.setNodeMarkup(pos, undefined, attrs);
    if (avecTexte(connu.type)) {
      // Le texte est au début de l'élément, avant ses exercices
      let fin = pos + 1;
      noeud.forEach((enfant) => {
        if (!estType(enfant.type.name)) fin += enfant.nodeSize;
      });
      const blocs = (element.content?.length ? element.content : [{ type: 'paragraph' }])
        .map(b => state.schema.nodeFromJSON(b));
      tr = tr.replaceWith(pos + 1, fin, blocs);
    }
    this.editor.view.dispatch(tr.setMeta(META_SYNCHRO, true).setMeta('addToHistory', false).setMeta('isRemote', true));
    const lu = this.lire().find(l => l.id === element.id);
    Object.assign(connu, { version: element.version, titre: lu?.titre ?? element.title, introduction: lu?.introduction ?? '', texte: lu?.texte ?? '' });
  }

  /** Change les identifiants dans le document, sans entrer dans l'historique (Ctrl+Z). */
  private renommer(noms: Record<string, string>) {
    const tr = this.editor.state.tr;
    this.editor.state.doc.descendants((noeud, pos) => {
      const nouveau = estType(noeud.type.name) ? noms[noeud.attrs.id] : undefined;
      if (nouveau) tr.setNodeMarkup(pos, undefined, { ...noeud.attrs, id: nouveau });
      return true;
    });
    if (tr.docChanged) {
      this.editor.view.dispatch(tr.setMeta(META_SYNCHRO, true).setMeta('addToHistory', false).setMeta('isRemote', true));
    }
    Object.entries(noms).forEach(([ancien, nouveau]) => {
      const connu = this.connus.get(ancien);
      if (connu && !this.connus.has(nouveau)) this.connus.set(nouveau, connu);
      this.connus.delete(ancien);
    });
  }

  /**
   * Prend la forme de l'arbre du serveur : parents, ordre, versions. Les textes déjà connus sont gardés : ils sont
   * ceux du document, pour que la comparaison ne voie pas de différence là où il n'y en a pas.
   */
  private apprendre(cours: CourseTree) {
    const avant = this.connus;
    this.connus = new Map();
    const parcourir = (elements: TreeElement[], parent: string | null) => elements.forEach(e => {
      const type = (Object.entries(TYPE_API).find(([, api]) => api === e.type)?.[0] ?? 'notion') as TypeElement;
      const ancien = avant.get(e.id);
      this.connus.set(e.id, {
        type,
        parent,
        enfants: (e.children ?? []).map(c => c.id),
        version: e.version,
        courseCount: e.courseCount ?? 1,
        titre: ancien?.titre ?? e.title ?? '',
        introduction: ancien?.introduction ?? e.introduction ?? '',
        texte: ancien?.texte ?? '',
      });
      parcourir(e.children ?? [], e.id);
    });
    const visibles = cours.elements.filter(e => !e.courseLevel);
    this.racines = visibles.map(e => e.id);
    parcourir(visibles, null);
  }

  /** Les éléments du document, parents avant enfants. */
  private lire(): Lu[] {
    const lus: Lu[] = [];
    const parcourir = (noeud: PMNode, parent: string | null) => {
      noeud.forEach(enfant => {
        if (!estType(enfant.type.name)) return;
        const id = enfant.attrs.id as string;
        const json = enfant.toJSON() as JSONContent;
        const blocs = avecTexte(enfant.type.name as TypeElement) ? blocsDe(json) : [];
        const enfants: string[] = [];
        enfant.forEach(e => {
          if (estType(e.type.name)) enfants.push(e.attrs.id);
        });
        lus.push({
          id,
          type: enfant.type.name as TypeElement,
          parent,
          enfants,
          titre: enfant.attrs.title ?? '',
          introduction: enfant.attrs.introduction ?? '',
          texte: blocs.length ? JSON.stringify(blocs) : '',
          blocs,
        });
        parcourir(enfant, id);
      });
    };
    parcourir(this.editor.state.doc, null);
    return lus;
  }

  private trouver(id: string): { noeud: PMNode; pos: number } | null {
    let trouve: { noeud: PMNode; pos: number } | null = null;
    this.editor.state.doc.descendants((noeud, pos) => {
      if (trouve) return false;
      if (estType(noeud.type.name) && noeud.attrs.id === id) trouve = { noeud, pos };
      return !trouve;
    });
    return trouve;
  }

  /** Remplace tout le document, en gardant le curseur dans le même élément s'il existe encore. */
  private remplacerDocument(document: JSONContent) {
    const { state } = this.editor;
    const ici = state.selection.from;
    let repere: { id: string; decalage: number } | null = null;
    const $pos = state.doc.resolve(Math.min(ici, state.doc.content.size));
    for (let d = $pos.depth; d > 0; d--) {
      const n = $pos.node(d);
      if (estType(n.type.name)) {
        repere = { id: n.attrs.id, decalage: ici - $pos.before(d) };
        break;
      }
    }
    const doc = state.schema.nodeFromJSON(document);
    let tr = state.tr.replaceWith(0, state.doc.content.size, doc.content);
    if (repere) {
      const cible = (() => {
        let p: number | null = null;
        tr.doc.descendants((n, pos) => {
          if (p !== null) return false;
          if (estType(n.type.name) && n.attrs.id === repere!.id) p = pos + repere!.decalage;
          return p === null;
        });
        return p;
      })();
      if (cible !== null) {
        try {
          tr = tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(cible, tr.doc.content.size))));
        } catch { /* le curseur reste où ProseMirror le met */ }
      }
    }
    this.editor.view.dispatch(tr.setMeta(META_SYNCHRO, true).setMeta('addToHistory', false).setMeta('isRemote', true));
  }
}
