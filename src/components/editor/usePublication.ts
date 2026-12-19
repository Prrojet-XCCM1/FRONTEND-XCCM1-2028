import { useCallback, useEffect, useRef, useState } from 'react';
import { VersionsService, type Changement, type VersionCours } from '@/lib/services/VersionsService';

/**
 * Où en est le cours par rapport à ce que lisent les étudiants :
 * - inconnu : pas encore lu, ou serveur sans historique (PostgreSQL) ;
 * - jamais : aucune version publiée ;
 * - retire : il a été publié, puis remis en brouillon ; les étudiants ne le voient plus ;
 * - aJour : les étudiants lisent exactement le brouillon ;
 * - aPublier : le brouillon a changé depuis la version en ligne.
 */
export type EtatPublication = 'inconnu' | 'jamais' | 'retire' | 'aJour' | 'aPublier';

export interface Publication {
  etat: EtatPublication;
  /** Versions publiées, de la plus récente à la plus ancienne. */
  versions: VersionCours[];
  /** Version que lisent les étudiants. */
  enLigne: VersionCours | null;
  /** Ce que la prochaine publication changera, depuis la version en ligne. */
  changements: Changement[];
  /** Relit les versions et compare le brouillon à la version en ligne. */
  recalculer: () => Promise<void>;
  /** Le brouillon vient de changer. */
  marquerModifie: () => void;
  /** Le panneau d'historique est ouvert : la liste des changements suit le brouillon. */
  suivre: (oui: boolean) => void;
}

interface Lu {
  /** Cours lu : à un changement de cours, l'ancien état n'est plus montré. */
  pour: number;
  etat: EtatPublication;
  versions: VersionCours[];
  changements: Changement[];
}

const ATTENTE_MS = 1500;

/** État de publication d'un cours enregistré élément par élément (serveur Couchbase). Inactif sinon. */
export function usePublication(courseId: number | null, actif: boolean): Publication {
  const [lu, setLu] = useState<Lu | null>(null);
  const suivi = useRef(false);
  const minuteur = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Une lecture plus ancienne qui arrive après une plus récente est ignorée
  const tour = useRef(0);

  const recalculer = useCallback(async () => {
    if (!actif || !courseId) return;
    const ce = ++tour.current;
    try {
      const versions = (await VersionsService.versions(courseId)).data ?? [];
      const enLigne = versions.find(v => v.current);
      const changements = enLigne ? (await VersionsService.comparer(courseId, enLigne.number)).data ?? [] : [];
      if (ce !== tour.current) return;
      const etat: EtatPublication = versions.length === 0 ? 'jamais' : !enLigne ? 'retire'
        : changements.length > 0 ? 'aPublier' : 'aJour';
      setLu({ pour: courseId, etat, versions, changements });
    } catch (e) {
      console.error('État de publication du cours', e);
    }
  }, [actif, courseId]);

  useEffect(() => {
    const t = setTimeout(() => void recalculer(), 0);
    return () => {
      clearTimeout(t);
      clearTimeout(minuteur.current);
    };
  }, [recalculer]);

  const marquerModifie = useCallback(() => {
    setLu(l => (l && l.etat === 'aJour' ? { ...l, etat: 'aPublier' } : l));
    if (!suivi.current) return;
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => void recalculer(), ATTENTE_MS);
  }, [recalculer]);

  const suivre = useCallback((oui: boolean) => {
    suivi.current = oui;
    if (oui) void recalculer();
  }, [recalculer]);

  const connu = actif && !!courseId && lu?.pour === courseId ? lu : null;
  return {
    etat: connu?.etat ?? 'inconnu',
    versions: connu?.versions ?? [],
    enLigne: connu?.versions.find(v => v.current) ?? null,
    changements: connu?.changements ?? [],
    recalculer,
    marquerModifie,
    suivre,
  };
}
