'use client';

/**
 * Panneau « Importer des connaissances » quand le cours s'enregistre élément par élément (serveur Couchbase).
 *
 * Il montre la bibliothèque du serveur : ses propres éléments (et ses autres cours), ceux que les autres enseignants
 * ont rendus visibles, et ceux de XCSM, filtrés par niveau et par titre. Un élément se glisse dans le cours, ou s'ajoute
 * avec « + » juste après l'élément où se trouve le curseur. Le serveur décide : ses propres éléments sont repris tels
 * quels (une correction se verra dans tous ses cours), ceux des autres sont copiés.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen, Building2, ChevronDown, ChevronRight, FileText, Globe, Loader2, Lock, Plus, Search, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { CourseControllerService } from '@/lib/services/CourseControllerService';
import { CourseTreeService, TreeElement } from '@/lib/services/CourseTreeService';
import { BibliothequeService, DocumentXcsm, ElementBibliotheque, Provenance, Visibilite } from '@/lib/services/BibliothequeService';
import { COULEURS, NIVEAUX, Niveau, TYPE_API, TypeElement } from '@/extensions/niveaux';
import { typeEditeur } from '@/utils/arbreEditeur';
import { DepotBibliotheque, XCCM_BIBLIOTHEQUE_MIME } from '@/types/editor.types';

const TAILLE = 30;

/** Filtre du panneau : un niveau, tous (null), ses autres cours, ou les documents de XCSM. */
type Filtre = Niveau | 'cours' | 'documents' | null;

/** Une ligne du panneau : un élément, ou un de ses autres cours. */
interface Item {
  id: string;
  type: TypeElement;
  titre: string;
  /** Début du texte d'une notion. */
  apercu?: string;
  visibilite?: Visibilite;
  auteur?: string;
  /** Nombre de ses cours qui contiennent l'élément (ses propres éléments seulement). */
  nombreCours?: number;
  xcsm?: boolean;
  /** Absent tant qu'ils ne sont pas lus. */
  enfants?: Item[];
  /** Un cours entier : ses racines s'ajoutent ensemble. */
  cours?: { id: number; racines: string[] };
  /** Un document décomposé par XCSM : ses racines, déjà connues (ce sont ses enfants), s'ajoutent ensemble. */
  document?: { racines: string[]; fichier?: string; nombre: number };
}

/** Le texte brut d'un contenu au format de l'éditeur. */
const texteBrut = (contenu: unknown): string => {
  if (!contenu || typeof contenu !== 'object') return '';
  if (Array.isArray(contenu)) return contenu.map(texteBrut).filter(Boolean).join(' ');
  const noeud = contenu as { text?: string; content?: unknown };
  return noeud.text ?? texteBrut(noeud.content);
};

const apercu = (contenu: unknown) => {
  const texte = texteBrut(contenu).replace(/\s+/g, ' ').trim();
  return texte ? (texte.length > 160 ? `${texte.slice(0, 157)}…` : texte) : undefined;
};

const depuisBibliotheque = (e: ElementBibliotheque): Item => ({
  id: e.id,
  type: typeEditeur(e.type) ?? 'notion',
  titre: e.title,
  apercu: e.type === 'NOTION' || e.type === 'EXERCICE' ? apercu(e.content) : undefined,
  visibilite: e.visibility,
  auteur: e.author?.name,
  nombreCours: e.courseCount,
  xcsm: e.source === 'XCSM' || e.source === 'XCSM_SIMULE',
  enfants: e.children?.map(depuisBibliotheque),
});

const depuisArbre = (e: TreeElement): Item => ({
  id: e.id,
  type: typeEditeur(e.type) ?? 'notion',
  titre: e.title,
  apercu: e.type === 'NOTION' || e.type === 'EXERCICE' ? apercu(e.content) : undefined,
  visibilite: e.visibility as Visibilite | undefined,
  nombreCours: e.courseCount,
  enfants: (e.children ?? []).map(depuisArbre),
});

/** Ce qu'on dépose : l'élément, ou les racines du cours, avec le plus haut niveau parmi eux. */
const depot = (item: Item): DepotBibliotheque | null => {
  if (item.document) {
    const niveaux = (item.enfants ?? []).map(e => e.type).filter((t): t is Niveau => t !== 'exercice');
    if (item.document.racines.length === 0) return null;
    return { ids: item.document.racines, niveau: NIVEAUX.find(n => niveaux.includes(n)) ?? 'partie' };
  }
  if (item.cours) {
    const niveaux = (item.enfants ?? []).map(e => e.type).filter((t): t is Niveau => t !== 'exercice');
    if (item.cours.racines.length === 0) return null;
    return { ids: item.cours.racines, niveau: NIVEAUX.find(n => niveaux.includes(n)) ?? 'partie' };
  }
  return item.type === 'exercice' ? null : { ids: [item.id], niveau: item.type };
};

const depuisDocument = (d: DocumentXcsm, sansTitre: string): Item => ({
  id: d.id,
  type: 'partie',
  titre: d.title || d.fileName || sansTitre,
  document: { racines: d.roots.map(r => r.id), fichier: d.fileName, nombre: d.elementCount },
  enfants: d.roots.map(depuisBibliotheque),
});

const ICONES_VISIBILITE: Record<Visibilite, React.ElementType> = { PRIVE: Lock, ETABLISSEMENT: Building2, PUBLIC: Globe };

interface Props {
  /** Cours ouvert : il n'apparaît pas parmi « ses autres cours ». */
  courseId: number | null;
  onClose: () => void;
  /** « + » : ajouter ces éléments à l'endroit du curseur. */
  onAjouter: (depot: DepotBibliotheque) => void;
}

export default function BibliothequePanel({ courseId, onClose, onAjouter }: Props) {
  const t = useTranslations('editor.bibliotheque');
  const tNiv = useTranslations('editor.niveaux');
  const { user } = useAuth();
  const moi = user?.id;
  const [source, setSource] = useState<Provenance>('MINE');
  /** null : tous les niveaux ; « cours » : ses autres cours ; « documents » : les documents de XCSM. */
  const [niveau, setNiveau] = useState<Filtre>(null);
  const [recherche, setRecherche] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(0);
  const [encore, setEncore] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async (numero: number) => {
    setChargement(true);
    setErreur(null);
    try {
      if (niveau === 'documents') {
        const liste = (await BibliothequeService.documentsXcsm(recherche, numero, TAILLE)).data ?? [];
        setItems(avant => (numero === 0 ? [] : avant).concat(liste.map(d => depuisDocument(d, t('untitled')))));
        setEncore(liste.length === TAILLE);
      } else if (niveau === 'cours') {
        const reponse = moi ? await CourseControllerService.getAuthorCourses(moi) : null;
        const mot = recherche.trim().toLowerCase();
        const cours = (reponse?.data ?? [])
          .filter(c => c.id && c.id !== courseId && (!mot || (c.title ?? '').toLowerCase().includes(mot)))
          .map((c): Item => ({ id: `cours-${c.id}`, type: 'partie', titre: c.title || t('untitled'), cours: { id: c.id!, racines: [] } }));
        setItems(cours);
        setEncore(false);
      } else {
        const liste = (await BibliothequeService.liste(source, niveau ? TYPE_API[niveau] as never : null, recherche,
          numero, TAILLE)).data ?? [];
        setItems(avant => (numero === 0 ? [] : avant).concat(liste.map(depuisBibliotheque)));
        setEncore(liste.length === TAILLE);
      }
      setPage(numero);
    } catch (e) {
      console.error('Bibliothèque', e);
      setErreur(t('error'));
    } finally {
      setChargement(false);
    }
  }, [source, niveau, recherche, moi, courseId, t]);

  // Une recherche part 300 ms après la dernière frappe
  useEffect(() => {
    const minuteur = setTimeout(() => charger(0), 300);
    return () => clearTimeout(minuteur);
  }, [charger]);

  /** XCSM s'ouvre sur ses documents : un document de plusieurs centaines d'éléments, vu à plat, serait illisible. */
  const changerSource = (nouvelle: Provenance) => {
    setSource(nouvelle);
    if (nouvelle === 'XCSM') setNiveau('documents');
    else if ((nouvelle !== 'MINE' && niveau === 'cours') || niveau === 'documents') setNiveau(null);
  };

  const sources: Provenance[] = ['MINE', 'TEACHERS', 'XCSM'];
  const filtres: Filtre[] = [
    ...(source === 'XCSM' ? ['documents' as const] : []),
    null,
    ...(source === 'MINE' ? ['cours' as const] : []),
    ...NIVEAUX,
  ];

  return (
    <div id="panneau-bibliotheque" className="flex h-full flex-col bg-white dark:bg-gray-800">
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{t('title')}</h2>
        <button onClick={onClose} className="text-gray-400 transition-colors hover:text-gray-600 dark:hover:text-gray-300" aria-label={t('close')}>
          <X size={16} />
        </button>
      </div>

      <div className="space-y-3 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-gray-100 p-1 dark:bg-gray-700">
          {sources.map(s => (
            <button
              key={s}
              data-source={s}
              onClick={() => changerSource(s)}
              className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${source === s ? 'bg-white text-purple-700 shadow-sm dark:bg-gray-800 dark:text-purple-300' : 'text-gray-600 hover:text-gray-900 dark:text-gray-300'}`}
            >
              {t(`sources.${s}`)}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            id="recherche-bibliotheque"
            type="text"
            value={recherche}
            onChange={e => setRecherche(e.target.value)}
            placeholder={t('search')}
            className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder-gray-500 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filtres.map(f => {
            const actif = niveau === f;
            const couleur = f && f !== 'cours' && f !== 'documents' ? COULEURS[f] : '#4B5563';
            return (
              <button
                key={f ?? 'tous'}
                data-niveau={f ?? 'tous'}
                onClick={() => setNiveau(f)}
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${actif ? 'text-white' : 'bg-white dark:bg-gray-800'}`}
                style={actif ? { backgroundColor: couleur, borderColor: couleur } : { color: couleur, borderColor: couleur }}
              >
                {f === null ? t('all') : f === 'cours' ? t('courses') : f === 'documents' ? t('documents') : tNiv(f)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
        {erreur && <p className="text-sm text-red-600">{erreur}</p>}
        {!erreur && !chargement && items.length === 0 && (
          <p className="py-6 text-center text-sm text-gray-500">
            {t(niveau === 'documents' ? 'emptyDocuments' : source === 'MINE' ? 'emptyMine' : 'empty')}
          </p>
        )}
        {items.map(item => (
          <Ligne key={item.id} item={item} source={source} onAjouter={onAjouter} />
        ))}
        {chargement && (
          <div className="flex justify-center py-3 text-gray-400"><Loader2 size={18} className="animate-spin" /></div>
        )}
        {encore && !chargement && (
          <button onClick={() => charger(page + 1)} className="w-full rounded-lg border border-dashed border-gray-300 py-2 text-xs text-gray-600 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300">
            {t('more')}
          </button>
        )}
      </div>

      <p className="border-t border-gray-200 px-4 py-3 text-[11px] leading-snug text-gray-500 dark:border-gray-700 dark:text-gray-400">
        {t('hint')}
      </p>
    </div>
  );
}

function Ligne({ item, source, onAjouter, profondeur = 0 }: {
  item: Item;
  source: Provenance;
  onAjouter: (depot: DepotBibliotheque) => void;
  profondeur?: number;
}) {
  const t = useTranslations('editor.bibliotheque');
  const tNiv = useTranslations('editor.niveaux');
  const [ouvert, setOuvert] = useState(false);
  const [enfants, setEnfants] = useState<Item[] | undefined>(item.enfants);
  const [racines, setRacines] = useState<string[] | undefined>(item.cours ? undefined : []);
  const [lecture, setLecture] = useState(false);
  const groupe = !!(item.cours || item.document);
  const couleur = item.cours ? '#2563EB' : item.document ? '#0F766E' : COULEURS[item.type];
  const feuille = !groupe && (item.type === 'exercice' || (item.type === 'notion' && enfants?.length === 0));

  /** Les enfants d'un élément de la liste, ou les racines d'un cours, ne sont lus qu'à la première ouverture. */
  const lire = async (): Promise<Item[]> => {
    if (enfants) return enfants;
    setLecture(true);
    try {
      if (item.cours) {
        const arbre = (await CourseTreeService.tree(item.cours.id)).data;
        const elements = (arbre?.elements ?? []).filter(e => !e.courseLevel);
        const lus = elements.map(depuisArbre);
        setRacines(elements.filter(e => e.type !== 'EXERCICE').map(e => e.id));
        setEnfants(lus);
        return lus;
      }
      const lus = (await BibliothequeService.element(item.id)).data?.children?.map(depuisBibliotheque) ?? [];
      setEnfants(lus);
      return lus;
    } finally {
      setLecture(false);
    }
  };

  const basculer = async () => {
    if (!ouvert) await lire().catch(e => console.error('Bibliothèque', e));
    setOuvert(o => !o);
  };

  /** Un cours se dépose avec ses racines : elles sont lues au besoin. */
  const preparer = async (): Promise<DepotBibliotheque | null> => {
    if (!item.cours) return depot(item);
    const lus = await lire();
    const ids = racines ?? lus.filter(e => e.type !== 'exercice').map(e => e.id);
    return depot({ ...item, enfants: lus, cours: { id: item.cours.id, racines: ids } });
  };

  const depotImmediat = item.cours
    ? (enfants && racines ? depot({ ...item, enfants, cours: { id: item.cours.id, racines } }) : null)
    : depot(item);
  const ajoutable = groupe || item.type !== 'exercice';
  const Visibilite = item.visibilite ? ICONES_VISIBILITE[item.visibilite] : null;

  return (
    <div
      data-element={item.cours ? `cours::${item.cours.id}` : item.id}
      className="rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800"
      style={{ borderLeft: `3px solid ${couleur}` }}
      draggable={!!depotImmediat}
      onDragStart={e => {
        e.stopPropagation();
        if (!depotImmediat) return;
        e.dataTransfer.setData(XCCM_BIBLIOTHEQUE_MIME, JSON.stringify(depotImmediat));
        e.dataTransfer.effectAllowed = 'copy';
      }}
    >
      <div className={`flex items-start gap-1.5 ${profondeur ? 'px-1.5 py-1.5' : 'p-2'}`}>
        <button
          onClick={basculer}
          disabled={feuille}
          className={`mt-0.5 shrink-0 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 ${feuille ? 'invisible' : ''}`}
          aria-label={ouvert ? t('collapse') : t('expand')}
        >
          {lecture ? <Loader2 size={14} className="animate-spin" /> : ouvert ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: couleur }}>
            {item.cours && <BookOpen size={11} />}
            {item.document && <FileText size={11} />}
            {item.cours ? t('course') : item.document ? t('document') : tNiv(item.type)}
          </div>
          <div className={`font-medium text-gray-900 dark:text-gray-100 ${profondeur ? 'text-xs' : 'text-sm'} line-clamp-2`}>{item.titre}</div>
          {item.apercu && <p className="mt-0.5 text-xs text-gray-500 line-clamp-2 dark:text-gray-400">{item.apercu}</p>}
          {item.document && (
            <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
              {[item.document.fichier, t('elements', { count: item.document.nombre })].filter(Boolean).join(' · ')}
            </p>
          )}
          {profondeur === 0 && !groupe && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500 dark:text-gray-400">
              {source === 'MINE' && item.nombreCours !== undefined && (
                <span>{item.nombreCours === 0 ? t('inNoCourse') : t('inCourses', { count: item.nombreCours })}</span>
              )}
              {source === 'TEACHERS' && item.auteur && <span>{t('by', { name: item.auteur })}</span>}
              {item.xcsm && <span>XCSM</span>}
              {Visibilite && item.visibilite && (
                <span className="inline-flex items-center gap-0.5"><Visibilite size={10} />{t(`visibility.${item.visibilite}`)}</span>
              )}
            </div>
          )}
        </div>
        {ajoutable && (
          <button
            data-ajouter={item.cours ? `cours::${item.cours.id}` : item.id}
            onClick={async () => {
              const d = await preparer().catch(() => null);
              if (d) onAjouter(d);
            }}
            title={t('add')}
            className="shrink-0 rounded-md p-1 text-purple-600 hover:bg-purple-50 dark:text-purple-300 dark:hover:bg-purple-900/30"
          >
            <Plus size={14} />
          </button>
        )}
      </div>
      {ouvert && enfants && (
        <div className="space-y-1 pb-2 pl-4 pr-2">
          {enfants.length === 0 && <p className="text-xs text-gray-400">{t('emptyElement')}</p>}
          {enfants.map(e => (
            <Ligne key={e.id} item={e} source={source} onAjouter={onAjouter} profondeur={profondeur + 1} />
          ))}
        </div>
      )}
    </div>
  );
}
