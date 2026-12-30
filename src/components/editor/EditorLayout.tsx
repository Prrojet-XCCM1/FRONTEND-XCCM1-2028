'use client';

import React, { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Editor } from '@tiptap/react';
import { useSearchParams } from 'next/navigation';
import { BadgeCheck, History, Sparkles, Wand2 } from 'lucide-react';
import { estPetitEcran, usePetitEcran } from '@/hooks/usePetitEcran';
import toast from 'react-hot-toast';
import {
  FaCloudUploadAlt,
  FaInfo,
  FaComments,
  FaFolderOpen,
  FaChalkboardTeacher,
  FaCog,
  FaSave,
  FaPaperPlane,
  FaTimes,
  FaGraduationCap,
  FaTasks,
  FaFileAlt,
  FaPlus,
  FaList,
  FaEye
} from 'react-icons/fa';
import TableOfContents from './TableOfContents';
import MainEditor from './MainEditor';
import StructureDeCours from './StructureDeCours';
import PdfPreview from './PdfPreview';
import { useTOC } from '@/hooks/useTOC';
import MyCoursesPanel from './MyCoursesPanel';
import { RecommendationsPanel } from './RecommendationsPanel';
import Navbar from '../layout/Navbar';
import { ChevronLeft, ChevronRight, BookOpen, CheckSquare } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLoading } from '@/contexts/LoadingContext';
import ConfirmModal from '../ui/ConfirmModal';
import { CourseControllerService, CourseCreateRequest, CourseUpdateRequest } from '@/lib';
import { ExercicesService } from '@/lib/services/ExercicesService';
import { EnseignantService } from '@/lib/services/EnseignantService';
import { EnrollmentControllerService } from '@/lib/services/EnrollmentControllerService';
import type { Exercise as ExerciseType, Submission } from '@/types/exercise';
import EditorEntranceModal from './EditorEntranceModal';
import CreateCourseModal from '@/components/create-course/page';
import { CollaborationProvider } from '@/contexts/CollaborationContext';
import CollaborationSync from './CollaborationSync';
import { Annonce, ChoixPartage, EtatSynchro, OptionsSynchro, Partage, SynchroCours } from './SynchroCours';
import SelecteurBranche from './SelecteurBranche';
import { Branch, BranchesService, CourseBranches } from '@/lib/services/BranchesService';
import { GenerationService } from '@/lib/services/GenerationService';
import BibliothequePanel from './BibliothequePanel';
import AvertissementPartage from './AvertissementPartage';
import HistoriquePanel, { ListeChangements } from './HistoriquePanel';
import HistoriqueElement from './HistoriqueElement';
import { usePublication, type EtatPublication } from './usePublication';
import { VersionsService } from '@/lib/services/VersionsService';
import { CourseTree, CourseTreeService } from '@/lib/services/CourseTreeService';
import type { Visibilite } from '@/lib/services/BibliothequeService';
import type { DepotBibliotheque } from '@/types/editor.types';
import { depuisAncienFormat, placeDepot, versAncienFormat } from '@/utils/arbreEditeur';
import { elementNeuf } from '@/extensions/niveaux';

/**
 * Comment l'éditeur ouvre le cours : dans la version officielle ou dans une branche, en écriture ou en lecture. Seul
 * l'auteur d'une branche y écrit ; la version officielle s'écrit avec le droit de la modifier. Sans réponse du serveur
 * sur les branches (serveur PostgreSQL), le cours s'ouvre comme avant, en écriture.
 */
function modeEdition(infos: CourseBranches | null, branche: number | null): Required<OptionsSynchro> {
  if (branche !== null) return { branche, lectureSeule: !infos?.branches.find(b => b.id === branche)?.mine };
  return { branche: null, lectureSeule: !!infos && !infos.canEditOfficial };
}

const messageErreur = (e: unknown) =>
  e instanceof ApiError ? (e.body?.message || e.message) : e instanceof Error ? e.message : String(e);

/** Ce que montre l'indicateur d'enregistrement. */
const LIBELLES_SYNCHRO: Record<EtatSynchro, { texte: string; couleur: string }> = {
  enregistre: { texte: 'Enregistré', couleur: 'text-green-600 dark:text-green-400' },
  modifie: { texte: 'Modifications…', couleur: 'text-gray-500 dark:text-gray-400' },
  enregistrement: { texte: 'Enregistrement…', couleur: 'text-purple-600 dark:text-purple-400' },
  erreur: { texte: 'Non enregistré', couleur: 'text-red-600 dark:text-red-400' },
};

/** Ce que montre l'indicateur sous le bouton Publier. */
const LIBELLES_PUBLICATION: Partial<Record<EtatPublication, { texte: string; titre: string; couleur: string }>> = {
  jamais: { texte: 'Brouillon', titre: "Pas encore publié : les étudiants ne voient pas ce cours", couleur: 'text-gray-500 dark:text-gray-400' },
  retire: { texte: 'Retiré', titre: "Remis en brouillon : les étudiants ne voient plus ce cours", couleur: 'text-gray-500 dark:text-gray-400' },
  aJour: { texte: 'En ligne', titre: 'Les étudiants lisent exactement ce brouillon', couleur: 'text-green-600 dark:text-green-400' },
  aPublier: { texte: 'À publier', titre: "Des changements ne sont pas encore publiés : les étudiants lisent la version précédente", couleur: 'text-amber-600 dark:text-amber-400' },
};
import ImageUploader from '../upload/ImageUploader';
import CollabInviteButton from './CollabInviteButton';
import CollaboratorsPanel from './CollaboratorsPanel';
import { getAuthToken } from '@/utils/authHelpers';
import { ApiError } from '@/lib/core/ApiError';
import AIGenerateCourseModal from './AIGenerateCourseModal';
import { useCoursPourChatbot } from './useCoursPourChatbot';
import {
  AI_GENERATION_OPEN_MODAL_EVENT,
  consumeAIGenerationModalOpenRequest,
} from '@/utils/aiGenerationNavigation';


interface EditorLayoutProps {
  children?: React.ReactNode;
}

/**
 * Right panel types matching original implementation
 */
type RightPanelType = 'structure' | 'info' | 'feedback' | 'author' | 'worksheet' | 'properties' | 'exercises' | 'grading' | 'preview' | 'recommendations' | 'history' | null;

/**
 * EditorLayout Component
 * 
 * Layout structure:
 * - Header: Fixed top toolbar (64px height)
 * - Content: Three columns below header
 *   - Left: Table of Contents (288px fixed) - Now with real-time extraction!
 *   - Center: Main editor (flexible width)
 *   - Right: IconBar (64px fixed) + Panel (288px when open)
 */
export const EditorLayout: React.FC<EditorLayoutProps> = ({ children }) => {
  const t = useTranslations('editor');
  // State for active right panel
  const [activePanel, setActivePanel] = useState<RightPanelType>('structure');
  const [showSidebar, setShowSidebar] = useState(true);
  // Petit écran : la table des matières et les panneaux passent par-dessus le texte, fermés au départ
  const petitEcran = usePetitEcran();
  const [petitEcranVu, setPetitEcranVu] = useState(false);
  if (petitEcran !== petitEcranVu) {
    setPetitEcranVu(petitEcran);
    if (petitEcran) {
      setShowSidebar(false);
      setActivePanel(null);
    }
  }

  // State for course title and current course ID
  const [courseTitle, setCourseTitle] = useState<string>("Nouveau cours");
  const [courseCategory, setCourseCategory] = useState<string>("Informatique");
  const [customCategory, setCustomCategory] = useState<string>("");
  const [courseDescription, setCourseDescription] = useState<string>("");
  const [courseImage, setCourseImage] = useState<string | undefined>(undefined);
  const [currentCourseId, setCurrentCourseId] = useState<number | null>(null);
  const [currentCourseAuthorId, setCurrentCourseAuthorId] = useState<string | null>(null);
  const [isLoadingCourse, setIsLoadingCourse] = useState(false);
  const [pendingContent, setPendingContent] = useState<any>(null);

  // Exercise management states
  const [exercises, setExercises] = useState<ExerciseType[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [editingExercise, setEditingExercise] = useState<ExerciseType | null>(null);
  const [selectedExercise, setSelectedExercise] = useState<ExerciseType | null>(null);
  const [exerciseLoading, setExerciseLoading] = useState(false);
  const [gradingLoading, setGradingLoading] = useState(false);
  const [exerciseStats, setExerciseStats] = useState({
    total: 0,
    published: 0,
    pendingGrading: 0
  });

  const { user } = useAuth();

  // State to store editor instance
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);
  // Le chatbot voit la partie du cours où se trouve le curseur : il peut aider à l'écrire
  useCoursPourChatbot(editorInstance, courseTitle);

  // Enregistrement élément par élément. modeArbre : vrai si le serveur garde les cours dans Couchbase, faux s'il
  // ne sait enregistrer que le cours entier (PostgreSQL), null tant qu'aucun cours n'est ouvert.
  const synchroRef = React.useRef<SynchroCours | null>(null);
  const [modeArbre, setModeArbre] = useState<boolean | null>(null);
  const [etatSynchro, setEtatSynchro] = useState<EtatSynchro>('enregistre');
  const [arbreEnAttente, setArbreEnAttente] = useState<CourseTree | null>(null);
  const [conflit, setConflit] = useState<{ titre: string; repondre: (garder: boolean) => void } | null>(null);
  /** Question posée avant de changer un élément que d'autres cours contiennent. */
  const [partage, setPartage] = useState<(Partage & { repondre: (choix: ChoixPartage) => void }) | null>(null);
  /** Change quand le partage ou la visibilité d'un élément change : la table des matières se redessine. */
  const [versionArbre, setVersionArbre] = useState(0);
  /** Les branches du projet du cours ouvert ; null hors projet ou sans réponse du serveur. */
  const [infosBranches, setInfosBranches] = useState<CourseBranches | null>(null);
  /** Branche ouverte dans l'éditeur ; null pour la version officielle. */
  const [branche, setBranche] = useState<number | null>(null);
  const [changementVersion, setChangementVersion] = useState(false);
  /** Le mode que reçoit la prochaine SynchroCours : réglé avant de la démarrer. */
  const modeRef = React.useRef<Required<OptionsSynchro>>({ branche: null, lectureSeule: false });
  const { lectureSeule } = modeEdition(infosBranches, branche);
  /** Dans une branche ou en lecture seule : bibliothèque, partage, historique et publication ne s'appliquent pas. */
  const horsOfficiel = branche !== null || lectureSeule;
  /** Éléments produits par l'IA et pas encore relus, dans l'ordre du cours : tant qu'il en reste, pas de publication. */
  const [aValider, setAValider] = useState<string[]>([]);
  const [confirmerToutValider, setConfirmerToutValider] = useState(false);
  const [publicationBloquee, setPublicationBloquee] = useState(false);
  /** Ce que lisent les étudiants, par rapport au brouillon (serveur Couchbase seulement). */
  const publication = usePublication(currentCourseId, modeArbre === true);
  const publicationRef = React.useRef(publication);
  useEffect(() => {
    publicationRef.current = publication;
  });
  /** Élément dont l'historique est ouvert. */
  const [historiqueDe, setHistoriqueDe] = useState<{ id: string; titre: string; nombreDeCours: number } | null>(null);
  /** Titre, catégorie, description et image tels que le serveur les a : ils s'enregistrent à part du texte. */
  const metaEnregistreesRef = React.useRef<string | null>(null);
  const { startLoading, stopLoading, isLoading: globalLoading } = useLoading();

  // Panel resizing states
  const [panelWidth, setPanelWidth] = useState(384); // Default to w-96 (24rem = 384px)
  const [isResizing, setIsResizing] = useState(false);

  const startResizing = (e: React.MouseEvent) => {
    setIsResizing(true);
    e.preventDefault();
  };

  const stopResizing = React.useCallback(() => {
    setIsResizing(false);
  }, []);

  const resize = React.useCallback((e: MouseEvent) => {
    if (isResizing) {
      // Correct width calculation:
      // Distance from right edge of window to mouse, minus the narrow icon bar (64px)
      const newWidth = window.innerWidth - e.clientX - 64;

      // Enforce min/max constraints
      if (newWidth > 320 && newWidth < window.innerWidth * 0.7) {
        setPanelWidth(newWidth);
      }
    }
  }, [isResizing]);

  useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', resize);
      window.addEventListener('mouseup', stopResizing);
    } else {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stopResizing);
    }
    return () => {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stopResizing);
    };
  }, [isResizing, resize, stopResizing]);

  useEffect(() => {
    if (isLoadingCourse || exerciseLoading || gradingLoading) {
      startLoading();
    } else {
      stopLoading();
    }
  }, [isLoadingCourse, exerciseLoading, gradingLoading, startLoading, stopLoading]);

  // Modal state for save/publish confirmation
  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    type: 'save' | 'publish' | null;
  }>({ isOpen: false, type: null });

  const [isEntranceModalOpen, setIsEntranceModalOpen] = useState(true);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('editor-entrance-modal', { detail: { open: isEntranceModalOpen } }));
  }, [isEntranceModalOpen]);

  useEffect(() => {
    const openStructureForTour = () => setActivePanel('structure');
    window.addEventListener('editor-onboarding-open-structure', openStructureForTour);
    return () => window.removeEventListener('editor-onboarding-open-structure', openStructureForTour);
  }, []);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isAIGenerateModalOpen, setIsAIGenerateModalOpen] = useState(false);
  const [isQuickCreateMenuOpen, setIsQuickCreateMenuOpen] = useState(false);
  const quickCreateMenuRef = React.useRef<HTMLDivElement | null>(null);

  const searchParams = useSearchParams();

  useEffect(() => {
    const openAIGenerationModal = () => {
      handleOpenAIGenerateCourseModal();
    };

    if (consumeAIGenerationModalOpenRequest()) {
      openAIGenerationModal();
    }

    window.addEventListener(AI_GENERATION_OPEN_MODAL_EVENT, openAIGenerationModal);
    return () => window.removeEventListener(AI_GENERATION_OPEN_MODAL_EVENT, openAIGenerationModal);
  }, []);

  useEffect(() => {
    if (!isQuickCreateMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (quickCreateMenuRef.current && !quickCreateMenuRef.current.contains(event.target as Node)) {
        setIsQuickCreateMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isQuickCreateMenuOpen]);

  // Handle initialization from query params
  useEffect(() => {
    const isNew = searchParams?.get('new') === 'true';
    const courseIdParam = searchParams?.get('courseId');

    if (isNew) {
      const title = searchParams?.get('title');
      const category = searchParams?.get('category');
      const description = searchParams?.get('description');

      if (title) setCourseTitle(title);
      if (category) setCourseCategory(category);
      if (description) setCourseDescription(description);

      setIsEntranceModalOpen(false);
    } else if (courseIdParam && currentCourseId === null && !isLoadingCourse && user?.id) {
      const id = Number(courseIdParam);
      if (!isNaN(id)) {
        loadSpecificCourse(id, user.id);
      }
    }
  }, [searchParams, currentCourseId, isLoadingCourse, user]);

  // Apply pending content when editor is ready
  useEffect(() => {
    if (editorInstance && pendingContent) {
      // Defer execution to avoid "flushSync was called from inside a lifecycle method"
      const timer = setTimeout(() => {
        try {
          editorInstance.commands.setContent(pendingContent);
          setPendingContent(null); // Clear after applying
        } catch (error) {
          console.error('Error applying content to editor:', error);
          // Don't show toast here as it might be annoying on every attempt
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [editorInstance, pendingContent]);

  /** Arrête d'enregistrer le cours ouvert : un autre va le remplacer dans l'éditeur. */
  const fermerSynchro = React.useCallback(() => {
    synchroRef.current?.arreter();
    synchroRef.current = null;
    setEtatSynchro('enregistre');
    setAValider([]);
  }, []);

  /**
   * Commence à enregistrer ce cours élément par élément.
   *
   * @param adopter vrai pour un cours tout juste créé : le document de l'éditeur lui est envoyé, au lieu d'être
   *                remplacé par l'arbre du serveur
   */
  const demarrerSynchro = React.useCallback((editor: Editor, cours: CourseTree, adopter: boolean) => {
    fermerSynchro();
    const synchro = new SynchroCours(editor, cours.id, {
      etat: setEtatSynchro,
      conflit: ({ titre }) => new Promise<boolean>(repondre => setConflit({ titre, repondre })),
      erreur: (message) => toast.error(`Enregistrement : ${message}`, { id: 'synchro-cours' }),
      partage: (p) => new Promise<ChoixPartage>(repondre => setPartage({ ...p, repondre })),
      arbre: () => {
        setVersionArbre(v => v + 1);
        setAValider(synchro.aValider());
      },
      modifie: () => publicationRef.current.marquerModifie(),
      statut: () => void publicationRef.current.recalculer(),
    }, user?.id, { ...modeRef.current });
    synchroRef.current = synchro;
    if (adopter) return synchro.adopter(cours);
    synchro.charger(cours);
    return Promise.resolve(true);
  }, [fermerSynchro, user?.id]);

  // Un arbre lu avant que l'éditeur soit prêt
  useEffect(() => {
    if (!editorInstance || !arbreEnAttente) return;
    const timer = setTimeout(() => {
      demarrerSynchro(editorInstance, arbreEnAttente, false);
      setArbreEnAttente(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [editorInstance, arbreEnAttente, demarrerSynchro]);

  useEffect(() => () => synchroRef.current?.arreter(), []);

  // Les écritures des autres éditeurs du cours (message SAVED du serveur, relayé par CollaborationSync)
  useEffect(() => {
    const recevoir = (e: Event) => {
      const annonce = (e as CustomEvent<Annonce>).detail;
      synchroRef.current?.recevoir(annonce).catch(err => console.error('Mise à jour depuis le serveur', err));
    };
    window.addEventListener('xccm:element-enregistre', recevoir);
    return () => window.removeEventListener('xccm:element-enregistre', recevoir);
  }, []);

  // Quitter la page avant la fin de l'enregistrement perdrait les dernières modifications
  useEffect(() => {
    if (etatSynchro === 'enregistre') return;
    const avertir = (e: BeforeUnloadEvent) => {
      synchroRef.current?.vider();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', avertir);
    return () => window.removeEventListener('beforeunload', avertir);
  }, [etatSynchro]);

  /**
   * Ouvre l'arbre du cours. Vrai si le serveur enregistre élément par élément ; faux s'il ne connaît que le cours
   * entier (réponse 501, serveur PostgreSQL).
   */
  const ouvrirArbre = React.useCallback(async (id: number, brancheOuverte: number | null = null): Promise<CourseTree | null> => {
    try {
      const cours = (await CourseTreeService.tree(id, false, brancheOuverte)).data ?? null;
      setModeArbre(true);
      return cours;
    } catch (error) {
      if (error instanceof ApiError && error.status === 501) {
        setModeArbre(false);
        return null;
      }
      throw error;
    }
  }, []);

  /** Un autre cours, ou un cours neuf, s'ouvre : il part de la version officielle, en écriture. */
  const oublierBranches = React.useCallback(() => {
    modeRef.current = { branche: null, lectureSeule: false };
    setInfosBranches(null);
    setBranche(null);
  }, []);

  // Le texte ne se change pas en lecture seule ; setEditable sans « update », pour ne rien enregistrer
  useEffect(() => {
    if (editorInstance && editorInstance.isEditable === lectureSeule) editorInstance.setEditable(!lectureSeule, false);
  }, [editorInstance, lectureSeule]);

  const estAuteur = !!user?.id && !!currentCourseAuthorId && user.id === currentCourseAuthorId;

  /** Ajoute au cours des éléments de la bibliothèque : glissés dans l'éditeur, ou « + » à l'endroit du curseur. */
  const ajouterDepuisBibliotheque = React.useCallback(async (depot: DepotBibliotheque, parentId: string | null,
    beforeId: string | null) => {
    const synchro = synchroRef.current;
    if (!synchro) return;
    if (modeRef.current.branche !== null || modeRef.current.lectureSeule) {
      toast.error("La bibliothèque s'utilise dans la version officielle du cours", { id: 'bibliotheque-branche' });
      return;
    }
    const attente = toast.loading('Ajout au cours…');
    try {
      const ajoutes = await synchro.ajouter(depot.ids, parentId, beforeId);
      toast.success(ajoutes.length > 1 ? `${ajoutes.length} éléments ajoutés au cours` : 'Élément ajouté au cours', { id: attente });
      if (ajoutes[0]) {
        setTimeout(() => document.querySelector(`.ProseMirror [data-id="${CSS.escape(ajoutes[0])}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      }
    } catch (e) {
      const message = e instanceof ApiError ? (e.body?.message || e.message) : e instanceof Error ? e.message : String(e);
      toast.error(`Ajout impossible : ${message}`, { id: attente });
    }
  }, []);

  const ajouterAuCurseur = (depot: DepotBibliotheque) => {
    if (!editorInstance) return;
    const { parentId, beforeId } = placeDepot(editorInstance.state.doc, editorInstance.state.selection.to, depot.niveau);
    ajouterDepuisBibliotheque(depot, parentId, beforeId);
  };

  /**
   * Un élément de la bibliothèque déposé sur la table des matières : avant la ligne visée, après, ou à la fin de
   * celle-ci. Si son niveau ne peut pas aller là, il va au plus près, comme dans le texte (placeDepot).
   */
  const deposerDansSommaire = (depot: DepotBibliotheque, cibleId: string | null, position: 'before' | 'after' | 'inside') => {
    if (!editorInstance) return;
    if (cibleId === null) {
      ajouterDepuisBibliotheque(depot, null, null);
      return;
    }
    const doc = editorInstance.state.doc;
    let debut = -1;
    let taille = 0;
    doc.descendants((noeud, pos) => {
      if (debut >= 0) return false;
      if (noeud.attrs?.id === cibleId) {
        debut = pos;
        taille = noeud.nodeSize;
        return false;
      }
      return true;
    });
    if (debut < 0) return;
    const vise = position === 'before' ? debut : position === 'after' ? debut + taille : debut + taille - 1;
    const { parentId, beforeId } = placeDepot(doc, vise, depot.niveau);
    ajouterDepuisBibliotheque(depot, parentId, beforeId);
  };

  /** Donne à ce cours sa propre copie d'un élément partagé avec d'autres cours. */
  const detacherElement = async (id: string) => {
    try {
      await synchroRef.current?.detacher(id);
      toast.success('Ce cours a maintenant sa propre copie de cet élément');
    } catch (e) {
      const message = e instanceof ApiError ? (e.body?.message || e.message) : e instanceof Error ? e.message : String(e);
      toast.error(`Détachement impossible : ${message}`);
    }
  };

  const LIBELLES_VISIBILITE: Record<Visibilite, string> = {
    PRIVE: 'privé', ETABLISSEMENT: 'visible par les enseignants de l\'établissement', PUBLIC: 'public',
  };

  /** Qui voit l'élément, et ce qu'il contient, dans la bibliothèque des autres enseignants. */
  const changerVisibilite = async (id: string, visibilite: Visibilite) => {
    try {
      await synchroRef.current?.changerVisibilite(id, visibilite);
      toast.success(`Élément ${LIBELLES_VISIBILITE[visibilite]}`);
    } catch (e) {
      const message = e instanceof ApiError ? (e.body?.message || e.message) : e instanceof Error ? e.message : String(e);
      toast.error(`Visibilité inchangée : ${message}`);
    }
  };

  /** Marque relu un élément produit par l'IA, ou tout le cours (id null). */
  const validerElements = async (id: string | null, avecEnfants: boolean) => {
    try {
      const restants = await synchroRef.current?.valider(id, avecEnfants);
      toast.success(restants
        ? t('aiReview.validatedSome', { count: restants })
        : t('aiReview.validatedAll'), { id: 'validation-ia' });
    } catch (e) {
      const message = e instanceof ApiError ? (e.body?.message || e.message) : e instanceof Error ? e.message : String(e);
      toast.error(`${t('aiReview.validateError')} : ${message}`);
    }
  };

  /** Remet une version publiée dans le brouillon : texte, plan, titre et description. */
  const restaurerVersion = async (numero: number) => {
    const synchro = synchroRef.current;
    if (!synchro) throw new Error("le cours n'est pas ouvert");
    const cours = await synchro.restaurer(() => VersionsService.restaurerVersion(synchro.courseId, numero));
    if (cours) {
      setCourseTitle(cours.title);
      setCourseDescription(cours.description ?? '');
      metaEnregistreesRef.current = JSON.stringify([cours.title, courseCategory, cours.description ?? '', courseImage]);
    }
  };

  /** Remet le texte qu'un élément avait à un état passé. */
  const restaurerRevision = async (elementId: string, version: number) => {
    const synchro = synchroRef.current;
    if (!synchro) throw new Error("le cours n'est pas ouvert");
    await synchro.restaurer(() => VersionsService.restaurerRevision(synchro.courseId, elementId, version));
  };

  /** Ouvre l'historique d'un élément, depuis la table des matières. */
  const ouvrirHistorique = (id: string) => {
    let titre = '';
    editorInstance?.state.doc.descendants(n => {
      if (n.attrs.id === id) titre = n.attrs.title || '';
      return !titre;
    });
    setHistoriqueDe({ id, titre, nombreDeCours: synchroRef.current?.nombreDeCours(id) ?? 1 });
  };

  /**
   * Ouvre le cours dans une autre version : la version officielle (null) ou une branche. Ce qui attend d'être
   * enregistré part d'abord, dans la version qu'on quitte.
   */
  const ouvrirVersion = async (id: number | null, infos: CourseBranches | null = infosBranches) => {
    const coursId = currentCourseId;
    const editor = editorInstance;
    if (!coursId || !editor) return;
    setChangementVersion(true);
    try {
      if (synchroRef.current && !(await synchroRef.current.vider())) return; // l'erreur est déjà montrée
      const arbre = (await CourseTreeService.tree(coursId, false, id)).data;
      if (!arbre) throw new Error('réponse vide');
      modeRef.current = modeEdition(infos, id);
      setBranche(id);
      setHistoriqueDe(null);
      if (activePanel === 'history') setActivePanel('structure');
      demarrerSynchro(editor, arbre, false);
      // L'adresse garde la version ouverte : la recharger ou la copier rouvre la même
      const url = new URL(window.location.href);
      if (id) url.searchParams.set('branch', String(id));
      else url.searchParams.delete('branch');
      window.history.replaceState(window.history.state, '', url);
      // Nombre de changements à jour
      BranchesService.forCourse(coursId).then(r => { if (r.data) setInfosBranches(r.data); }).catch(() => undefined);
    } catch (e) {
      toast.error(`Impossible d'ouvrir cette version : ${messageErreur(e)}`);
    } finally {
      setChangementVersion(false);
    }
  };

  /** Crée une branche du projet et l'ouvre : vrai si elle est créée. */
  const creerBranche = async (nom: string): Promise<boolean> => {
    const projet = infosBranches?.projectId;
    if (!projet || !currentCourseId) return false;
    try {
      const creee = (await BranchesService.create(projet, nom)).data;
      const infos = (await BranchesService.forCourse(currentCourseId)).data ?? null;
      setInfosBranches(infos);
      toast.success(`Branche « ${nom} » créée`);
      if (creee) await ouvrirVersion(creee.id, infos);
      return true;
    } catch (e) {
      toast.error(`Branche non créée : ${messageErreur(e)}`);
      return false;
    }
  };

  /** Supprime une de ses branches ; si elle est ouverte, l'éditeur revient d'abord à la version officielle. */
  const supprimerBranche = async (b: Branch) => {
    if (!currentCourseId) return;
    try {
      if (branche === b.id) await ouvrirVersion(null);
      await BranchesService.remove(b.projectId, b.id);
      setInfosBranches((await BranchesService.forCourse(currentCourseId)).data ?? null);
      toast.success(`Branche « ${b.name} » supprimée`);
    } catch (e) {
      toast.error(`Branche non supprimée : ${messageErreur(e)}`);
    }
  };

  const getAccessibleCourses = React.useCallback(async (userId: string) => {
    const [authorResponse, enrollmentsResponse, allCoursesResponse] = await Promise.all([
      CourseControllerService.getAuthorCourses(userId),
      EnrollmentControllerService.getMyEnrollments(),
      CourseControllerService.getAllCourses(),
    ]);

    const authorCourses = (authorResponse as any)?.data || [];
    const allCourses = (allCoursesResponse as any)?.data || [];
    const enrollments = enrollmentsResponse.data || [];

    const accessibleCourseIds = new Set<number>();

    authorCourses.forEach((course: any) => {
      if (typeof course.id === 'number') {
        accessibleCourseIds.add(course.id);
      }
    });

    enrollments
      .filter((enrollment: any) =>
        typeof enrollment.courseId === 'number' &&
        (enrollment.status === 'APPROVED' || enrollment.status === 'INVITED')
      )
      .forEach((enrollment: any) => {
        accessibleCourseIds.add(enrollment.courseId);
      });

    const mergedCourses = [
      ...authorCourses.filter((course: any) => typeof course.id === 'number' && accessibleCourseIds.has(course.id)),
      ...allCourses.filter((course: any) => typeof course.id === 'number' && accessibleCourseIds.has(course.id)),
    ];

    return mergedCourses.filter((course: any, index: number, array: any[]) =>
      course?.id && array.findIndex((item) => item?.id === course.id) === index
    );
  }, []);

  const fetchCourseContentById = React.useCallback(async (courseId: number) => {
    console.info('🔍 Fetching course content via service:', courseId);
    return await CourseControllerService.getEnrichedCourse(courseId);
  }, []);

  const loadSpecificCourse = async (id: number, userId: string) => {
    try {
      setIsLoadingCourse(true);
      // Chargement direct par ID : le backend autorise selon les droits (auteur,
      // collaborateur/éditeur via course_editors, ou inscription). On ne bloque plus
      // sur la liste pré-agrégée (getAccessibleCourses) qui excluait les cours non
      // publiés et les collaborations -> "Cours non trouvé dans votre bibliothèque".
      let resolvedCourse: any = null;
      try {
        const response = await fetchCourseContentById(id);
        // Le service renvoie ApiResponseEnrichedCourseResponse, on extrait .data
        resolvedCourse = (response as any)?.data || response;
      } catch (error) {
        console.error('Chargement du cours par ID échoué (accès refusé ?) :', error);
      }

      if (resolvedCourse && resolvedCourse.id) {
        fermerSynchro();
        let content = resolvedCourse.content;

        // Handle cases where content might be a string (JSON) instead of an object
        if (typeof content === 'string' && content.trim().startsWith('{')) {
          try {
            content = JSON.parse(content);
          } catch (e) {
            console.error('Failed to parse content JSON string:', e);
          }
        }

        // Les branches du projet du cours, et celle que demande l'adresse (?branch=N)
        const coursId: number = resolvedCourse.id || id;
        const infos = await BranchesService.forCourse(coursId).then(r => r.data ?? null).catch(() => null);
        const demandee = Number(searchParams?.get('branch'));
        const choisie = infos?.branches.some(b => b.id === demandee) ? demandee : null;
        modeRef.current = modeEdition(infos, choisie);
        setInfosBranches(infos);
        setBranche(choisie);
        const arbre = await ouvrirArbre(coursId, choisie);
        if (arbre) setArbreEnAttente(arbre);
        else setPendingContent(depuisAncienFormat(content) || '');
        metaEnregistreesRef.current = JSON.stringify([resolvedCourse.title || 'Sans titre', resolvedCourse.category || 'Informatique',
          resolvedCourse.description || '', resolvedCourse.photoUrl || resolvedCourse.coverImage]);
        setCurrentCourseId(resolvedCourse.id || id);
        setCurrentCourseAuthorId(resolvedCourse.author?.id || null);
        setCourseTitle(resolvedCourse.title || "Sans titre");
        setCourseCategory(resolvedCourse.category || "Informatique");
        setCourseDescription(resolvedCourse.description || "");
        setCourseImage(resolvedCourse.photoUrl || resolvedCourse.coverImage);

        toast.success(`Cours "${resolvedCourse.title || 'Sans titre'}" chargé`);
        setIsEntranceModalOpen(false);
        setActivePanel(estPetitEcran() ? null : 'structure');
      } else {
        toast.error('Cours introuvable ou accès non autorisé.');
      }
    } catch (error) {
      console.error('Erreur chargement cours spécifique:', error);
      toast.error('Impossible de charger le cours spécifié.');
    } finally {
      setIsLoadingCourse(false);
    }
  };

  // Extract TOC from editor in real-time
  const [tocItems, refreshTOC] = useTOC(editorInstance, 300);

  // Load exercises when course changes
  useEffect(() => {
    if (currentCourseId) {
      loadExercises();
      calculateExerciseStats();
    }
  }, [currentCourseId]);

  // Load submissions for grading
  useEffect(() => {
    if (selectedExercise?.id) {
      loadSubmissions(selectedExercise.id);
    }
  }, [selectedExercise]);

  const loadExercises = async () => {
    if (!currentCourseId) return;

    try {
      setExerciseLoading(true);
      const resp = await ExercicesService.getExercisesForCourse(currentCourseId);
      const list = (resp as any)?.data || [];
      const mapped = list.map((e: any) => ({
        id: e.id ?? 0,
        courseId: e.courseId ?? currentCourseId,
        title: e.title ?? '',
        description: e.description ?? '',
        maxScore: e.maxScore ?? 0,
        dueDate: e.dueDate ?? '',
        createdAt: e.createdAt ?? new Date().toISOString(),
        status: (e.status as any) || 'DRAFT'
      }));
      setExercises(mapped);
    } catch (error) {
      console.error('Error loading exercises:', error);
      toast.error(t('toast.exerciseLoadError'));
    } finally {
      setExerciseLoading(false);
    }
  };

  const loadSubmissions = async (exerciseId: number) => {
    try {
      setGradingLoading(true);
      const resp = await EnseignantService.getSubmissions(exerciseId);
      const subs = (resp as any)?.data || [];
      setSubmissions(subs);
    } catch (error) {
      console.error('Error loading submissions:', error);
      toast.error(t('toast.submissionLoadError'));
    } finally {
      setGradingLoading(false);
    }
  };

  const calculateExerciseStats = () => {
    const total = exercises.length;
    const published = exercises.filter(e => e.status === 'PUBLISHED').length;
    const pendingGrading = submissions.filter(s => !s.graded).length;

    setExerciseStats({ total, published, pendingGrading });
  };

  // ---------- Exercise handlers (create / edit / save / delete / grade) ----------
  const handleCreateExercise = () => {
    if (!currentCourseId) {
      toast.error(t('toast.createBeforeExercise'));
      return;
    }

    const newExercise: ExerciseType = {
      id: 0,
      courseId: currentCourseId,
      title: '',
      description: '',
      maxScore: 10,
      createdAt: new Date().toISOString(),
      status: 'DRAFT'
    } as ExerciseType;

    setEditingExercise(newExercise);
  };

  const handleEditExercise = (exercise: ExerciseType) => {
    setEditingExercise(exercise);
  };

  const handleSaveExercise = async (exercise: ExerciseType | null) => {
    if (!exercise) return;
    try {
      setExerciseLoading(true);

      let reponse;
      if (exercise.id && exercise.id > 0) {
        reponse = await EnseignantService.updateExercise(exercise.id, {
          title: exercise.title,
          description: exercise.description,
          maxScore: exercise.maxScore,
          dueDate: exercise.dueDate,
        });
        toast.success(t('toast.exerciseUpdated'));
      } else {
        if (!currentCourseId) throw new Error('Course ID manquant');
        reponse = await EnseignantService.createExercise(currentCourseId, {
          title: exercise.title,
          description: exercise.description,
          maxScore: exercise.maxScore,
          dueDate: exercise.dueDate,
        });
        toast.success(t('toast.exerciseCreated'));
      }
      // Avec Couchbase, une date limite appartient à une classe : sans classe, elle n'est pas gardée
      if (exercise.dueDate && !reponse?.data?.dueDate) {
        toast("La date limite n'est pas gardée : ce cours n'est dans aucune classe. Ajoutez-le à une classe pour fixer une date.",
          { icon: '⚠️', duration: 7000, id: 'date-limite' });
      }
      if (modeArbre) publication.marquerModifie();

      setEditingExercise(null);
      await loadExercises();
      calculateExerciseStats();
    } catch (error) {
      console.error('Erreur saving exercise', error);
      toast.error(t('toast.exerciseSaveError'));
    } finally {
      setExerciseLoading(false);
    }
  };

  const handleDeleteExercise = async (exerciseId: number) => {
    if (!confirm(t('toast.exerciseDeleteConfirm'))) return;
    try {
      setExerciseLoading(true);
      await EnseignantService.deleteExercise(exerciseId);
      toast.success(t('toast.exerciseDeleted'));
      await loadExercises();
      calculateExerciseStats();
    } catch (error) {
      console.error('Erreur suppression exercice', error);
      toast.error(t('toast.exerciseDeleteError'));
    } finally {
      setExerciseLoading(false);
    }
  };

  const handleGradeSubmission = async (submissionId: number, score: number, feedback?: string) => {
    try {
      setGradingLoading(true);
      await EnseignantService.gradeSubmission(submissionId, { score, feedback });
      toast.success(t('toast.gradeSuccess'));
      if (selectedExercise?.id) await loadSubmissions(selectedExercise.id);
      await loadExercises();
      calculateExerciseStats();
    } catch (error) {
      console.error('Erreur notation', error);
      toast.error(t('toast.gradeError'));
    } finally {
      setGradingLoading(false);
    }
  };

  // Handle TOC item click - scroll to node
  const handleTOCItemClick = (itemId: string) => {
    if (!editorInstance) return;
    // Sur un téléphone, la table des matières cache le texte : elle se referme sur l'élément choisi
    if (petitEcran) setShowSidebar(false);

    // Find the node by data-id attribute
    const editorDom = editorInstance.view.dom;
    const element = editorDom.querySelector(`[data-id="${itemId}"]`);

    if (element) {
      // Focus the editor to ensure proper interaction
      editorInstance.view.focus();

      // Scroll element to the beginning of viewport (top alignment)
      // Using 'start' instead of 'center' for accurate positioning at content start
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Ref for MainEditor to handle imperative updates from TOC
  const editorRef = React.useRef<{ handleTOCAction: (action: 'rename' | 'delete' | 'move' | 'copy' | 'paste' | 'duplicate' | 'add', itemId: string, payload?: any) => void }>(null);

  // Ref for auto-save timer
  const autoSaveTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const skipNextAutoSaveRef = React.useRef(false);

  const handleTOCItemRename = (itemId: string, newTitle: string) => {
    if (editorRef.current && !lectureSeule) {
      editorRef.current.handleTOCAction('rename', itemId, newTitle);
    }
  };

  const handleTOCItemDelete = (itemId: string) => {
    if (editorRef.current && !lectureSeule) {
      editorRef.current.handleTOCAction('delete', itemId);
    }
  };

  /**
   * Toggle panel - close if same icon clicked, switch if different
   */
  const togglePanel = (panelType: RightPanelType) => {
    if (activePanel === panelType) {
      setActivePanel(null); // Close if clicking same icon
    } else {
      setActivePanel(panelType); // Switch to new panel
    }
  };

  /**
   * IconBar Button Component
   */
  const IconButton = ({
    icon,
    label,
    panelType,
    colorClass = 'text-purple-600 dark:text-purple-400',
    disabled = false,
    badge
  }: {
    icon: React.ReactNode;
    label: string;
    panelType: RightPanelType;
    colorClass?: string;
    disabled?: boolean;
    badge?: number;
  }) => {
    const isActive = activePanel === panelType;

    return (
      <button
        onClick={() => !disabled && togglePanel(panelType)}
        disabled={disabled}
        className={`relative flex h-12 w-12 items-center justify-center rounded-lg transition-all ${isActive
          ? `${colorClass} bg-purple-100 dark:bg-purple-900`
          : disabled
            ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
            : 'text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
        title={disabled ? `Créer un cours d'abord pour ${label.toLowerCase()}` : label}
      >
        <span className="text-xl">{icon}</span>
        {badge && badge > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </button>
    );
  };

  /**
   * Met le numéro d'un cours qui vient d'être créé dans l'adresse : recharger la page le rouvre au lieu d'un éditeur
   * vide. Les paramètres d'un cours neuf (new, title…) sont retirés, sinon le rechargement repartirait d'un cours neuf.
   */
  const garderCoursDansAdresse = (id: number) => {
    const url = new URL(window.location.href);
    for (const nom of ['new', 'title', 'category', 'description', 'branch']) url.searchParams.delete(nom);
    url.searchParams.set('courseId', String(id));
    window.history.replaceState(window.history.state, '', url);
  };

  /**
   * Enregistre le cours, et le publie si demandé. Avec un serveur Couchbase, le texte s'enregistre déjà élément par
   * élément pendant la frappe : ce bouton termine ce qui attend, et enregistre titre, catégorie et description.
   * Avec un serveur PostgreSQL, le cours entier part, comme avant.
   */
  const handleSave = async (publish: boolean = false, silent: boolean = false) => {
    if (!editorInstance) {
      if (!silent) toast.error(t('toast.editorNotLoaded'));
      return;
    }

    if (!user) {
      if (!silent) toast.error(t('toast.notLoggedIn'));
      return;
    }

    const meta = {
      title: courseTitle.trim() || "Cours sans titre",
      category: courseCategory.trim() || "Informatique",
      description: courseDescription.trim() || "Description du cours",
    };
    const contenuEntier = () => versAncienFormat(editorInstance.getJSON()) as CourseUpdateRequest['content'];

    try {
      let id = currentCourseId;
      const nouveau = !id;
      if (!id) {
        // Le cours est créé sans texte : celui-ci part ensuite, élément par élément si le serveur le permet
        const createData: CourseCreateRequest = { ...meta, photoUrl: courseImage };
        const response = await CourseControllerService.createCourse(user.id, createData);
        id = ((response as any).data || response)?.id as number;
        if (!id) throw new Error("Impossible de récupérer l'ID du cours créé.");
        setCurrentCourseId(id);
        garderCoursDansAdresse(id);
        setCurrentCourseAuthorId(user.id);
        metaEnregistreesRef.current = JSON.stringify([courseTitle, courseCategory, courseDescription, courseImage]);
        const arbre = await ouvrirArbre(id);
        if (arbre) {
          if (!await demarrerSynchro(editorInstance, arbre, true)) return;
        } else {
          await CourseControllerService.updateCourse(id, { ...meta, coverImage: courseImage, photoUrl: courseImage, content: contenuEntier() });
        }
      } else if (synchroRef.current) {
        if (!await synchroRef.current.vider()) return; // l'erreur est déjà montrée
        if (synchroRef.current.branche !== null || synchroRef.current.lectureSeule) {
          // Seul le texte s'écrit dans une branche ; les informations du cours restent celles de la version officielle
          if (!silent && synchroRef.current.branche !== null) toast.success('Branche enregistrée');
          return;
        }
        await CourseControllerService.updateCourse(id, { ...meta, coverImage: courseImage, photoUrl: courseImage });
        metaEnregistreesRef.current = JSON.stringify([courseTitle, courseCategory, courseDescription, courseImage]);
      } else {
        const updateData: CourseUpdateRequest = { ...meta, coverImage: courseImage, photoUrl: courseImage, content: contenuEntier() };
        await CourseControllerService.updateCourse(id, updateData);
      }

      if (publish) {
        await CourseControllerService.updateCourseStatus(id, 'PUBLISHED');
        if (synchroRef.current) void publication.recalculer();
      }

      if (!silent) {
        toast.success(publish ? t('toast.publishSuccess') : nouveau ? t('toast.createSuccess') : t('toast.updateSuccess'));
      }
    } catch (error: any) {
      console.error("Erreur sauvegarde :", error);
      const message =
        error instanceof ApiError
          ? (error.body?.message || error.body?.error || error.message)
          : (error?.response?.data?.message || error?.message || "Erreur de communication avec le serveur.");
      if (!silent) toast.error(`${t('toast.saveError')} : ${message}`);
    }
  };

  // Avec un serveur Couchbase, titre, catégorie, description et image s'enregistrent seuls, comme le texte
  useEffect(() => {
    if (!modeArbre || horsOfficiel || !currentCourseId || metaEnregistreesRef.current === null) return;
    const actuelles = JSON.stringify([courseTitle, courseCategory, courseDescription, courseImage]);
    if (actuelles === metaEnregistreesRef.current) return;
    const timer = setTimeout(async () => {
      try {
        await CourseControllerService.updateCourse(currentCourseId, {
          title: courseTitle.trim() || "Cours sans titre",
          category: courseCategory.trim() || "Informatique",
          description: courseDescription.trim() || "Description du cours",
          coverImage: courseImage,
          photoUrl: courseImage,
        });
        metaEnregistreesRef.current = actuelles;
      } catch (error) {
        console.error('Enregistrement des informations du cours', error);
        toast.error("Les informations du cours n'ont pas pu être enregistrées", { id: 'meta-cours' });
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [modeArbre, horsOfficiel, currentCourseId, courseTitle, courseCategory, courseDescription, courseImage]);

  const triggerSaveConfirm = (isPublish: boolean) => {
    // Un cours produit par l'IA ne se publie qu'une fois relu (le serveur le refuse aussi)
    if (isPublish && modeArbre && !horsOfficiel && aValider.length > 0) {
      setPublicationBloquee(true);
      return;
    }
    setConfirmConfig({ isOpen: true, type: isPublish ? 'publish' : 'save' });
    // Ce que la publication va changer, une fois enregistré ce qui attend
    const synchro = synchroRef.current;
    if (isPublish && synchro) void synchro.vider().then(() => publication.recalculer());
  };

  /** Sous le message de publication : ce que les étudiants verront changer. */
  const detailsPublication = () => {
    switch (publication.etat) {
      case 'jamais':
        return <p className="text-xs text-gray-500">Première publication : les étudiants inscrits pourront lire tout le cours.</p>;
      case 'retire':
        return <p className="text-xs text-gray-500">Le cours a été retiré : il redevient visible des étudiants.</p>;
      case 'aJour':
        return <p className="text-xs text-gray-500">Aucun changement depuis la version {publication.enLigne?.number} : les étudiants lisent déjà ce brouillon.</p>;
      case 'aPublier':
        return (
          <div id="publication-changements">
            <p className="mb-1 text-xs font-medium text-gray-700 dark:text-gray-200">Ce que les étudiants verront changer :</p>
            <ListeChangements changements={publication.changements} max={8} />
          </div>
        );
      default:
        return null;
    }
  };

  const handleConfirmedAction = () => {
    if (confirmConfig.type === 'publish') {
      handleSave(true);
    } else if (confirmConfig.type === 'save') {
      handleSave(false);
    }
    setConfirmConfig({ isOpen: false, type: null });
  };

  const handleAIGenerated = async (jobId: string | null, content: object, title: string, description: string) => {
    if (!user?.id) {
      toast.error(t('toast.notLoggedIn'));
      throw new Error('Utilisateur non connecté');
    }

    const finalTitle = title.trim() || 'Cours généré par IA';
    const finalDescription = description.trim() || "Cours généré avec l'IA";
    const finalCategory = courseCategory.trim() || 'Informatique';

    try {
      const createData: CourseCreateRequest = {
        title: finalTitle,
        content: content as CourseCreateRequest['content'],
        category: finalCategory,
        description: finalDescription,
        photoUrl: courseImage,
      };

      // Le serveur crée le cours à partir de la génération : ses éléments sont alors à valider avant la publication
      const response = jobId
        ? await GenerationService.createCourse(jobId, { title: finalTitle, description: finalDescription, category: finalCategory, photoUrl: courseImage })
        : await CourseControllerService.createCourse(user.id, createData);
      const responseData = (response as any).data || response;
      const createdCourseId = responseData?.id;

      if (!createdCourseId) {
        throw new Error("Impossible de récupérer l'ID du cours créé.");
      }

      fermerSynchro();
      oublierBranches();
      setCourseTitle(finalTitle);
      setCourseDescription(finalDescription);
      setCurrentCourseId(createdCourseId);
      // L'adresse garde le cours : il se relit souvent en plusieurs fois avant d'être publié
      garderCoursDansAdresse(createdCourseId);
      setCurrentCourseAuthorId(user.id);
      metaEnregistreesRef.current = JSON.stringify([finalTitle, courseCategory, finalDescription, courseImage]);

      // Le serveur a découpé le cours en éléments : l'éditeur les relit
      const arbre = await ouvrirArbre(createdCourseId);
      if (arbre) {
        if (editorInstance) demarrerSynchro(editorInstance, arbre, false);
        else setArbreEnAttente(arbre);
      } else if (editorInstance) {
        skipNextAutoSaveRef.current = true;
        editorInstance.commands.setContent(depuisAncienFormat(content));
      } else {
        setPendingContent(depuisAncienFormat(content));
      }

      setIsEntranceModalOpen(false);
      setActivePanel(estPetitEcran() ? null : 'structure');
      toast.success(`Cours "${finalTitle}" généré et enregistré`);
    } catch (error: unknown) {
      console.error('Erreur création du cours généré par IA :', error);
      const message =
        error instanceof ApiError
          ? (error.body?.message || error.body?.error || error.message)
          : error instanceof Error
            ? error.message
            : "Erreur de communication avec le serveur.";
      toast.error(`${t('toast.saveError')} : ${message}`);
      throw error;
    }
  };

  const handleOpenCreateCourseModal = () => {
    setIsEntranceModalOpen(false);
    setIsAIGenerateModalOpen(false);
    setIsQuickCreateMenuOpen(false);
    setIsCreateModalOpen(true);
  };

  const handleOpenAIGenerateCourseModal = () => {
    setIsEntranceModalOpen(false);
    setIsCreateModalOpen(false);
    setIsQuickCreateMenuOpen(false);
    setIsAIGenerateModalOpen(true);
  };

  const handleCreateCourse = (data: { title: string; category: string; description: string }) => {
    setCourseTitle(data.title);
    setCourseCategory(data.category);
    setCustomCategory(["Informatique", "Mathématiques", "Physique", "Langues"].includes(data.category) ? "" : data.category);
    setCourseDescription(data.description);
    fermerSynchro();
    oublierBranches();
    setModeArbre(null);
    metaEnregistreesRef.current = null;
    setCurrentCourseId(null);
    setCurrentCourseAuthorId(null);
    if (editorInstance) {
      editorInstance.commands.setContent('');
    }
    setIsCreateModalOpen(false);
    toast.success(t('toast.courseInit'));
  };

  /**
   * Handle editor content change
   */
  const handleEditorChange = (content: string) => {
    // Determine title from content if needed? No, title is separate.
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    // Un cours ouvert s'enregistre élément par élément (SynchroCours) ; ici, seulement le premier enregistrement
    // d'un cours neuf, ou le cours entier avec un serveur PostgreSQL
    if (synchroRef.current) return;

    // Debounced auto-save
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(() => {
      handleSave(false, true); // Auto-save, silent
    }, 2000); // 2 seconds debounce
  };

  return (
    <CollaborationProvider courseId={currentCourseId}>
      <div className="flex flex-col h-screen overflow-hidden bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 font-sans transition-colors duration-200">
        {/* Entrance Modal */}
        <EditorEntranceModal
          isOpen={isEntranceModalOpen}
          onClose={() => setIsEntranceModalOpen(false)}
          onCreateNew={(title) => {
            setCourseTitle(title);
            setIsEntranceModalOpen(false);
            fermerSynchro();
            oublierBranches();
            setModeArbre(null);
            metaEnregistreesRef.current = null;
            setCurrentCourseId(null);
            setCurrentCourseAuthorId(null);
            // Le cours ouvert avant ne doit pas revenir au rechargement : le neuf prendra sa place une fois créé
            const url = new URL(window.location.href);
            url.searchParams.delete('courseId');
            url.searchParams.delete('branch');
            window.history.replaceState(window.history.state, '', url);
            if (editorInstance) {
              // Une partie, avec un chapitre, un paragraphe et une notion, pour commencer à écrire tout de suite
              editorInstance.commands.setContent({ type: 'doc', content: [elementNeuf('partie')] });
            }
          }}
          onModifyExisting={() => {
            setIsEntranceModalOpen(false);
            setActivePanel('author'); // Open 'Mes Cours' panel
          }}
          onGenerateCourse={handleOpenAIGenerateCourseModal}
        />

        {/* Course Creation Modal */}
        <CreateCourseModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSubmit={handleCreateCourse}
        />

        {/* AI Course Generation Modal */}
        <AIGenerateCourseModal
          isOpen={isAIGenerateModalOpen}
          onClose={() => setIsAIGenerateModalOpen(false)}
          onGenerated={handleAIGenerated}
        />

        {/* Confirmation Modal */}
        <ConfirmModal
          isOpen={confirmConfig.isOpen}
          onClose={() => setConfirmConfig({ isOpen: false, type: null })}
          onConfirm={handleConfirmedAction}
          title={confirmConfig.type === 'publish' ? t('confirm.publishTitle') : t('confirm.saveTitle')}
          message={confirmConfig.type === 'publish'
            ? t('confirm.publishMessage')
            : t('confirm.saveMessage')
          }
          details={confirmConfig.type === 'publish' && modeArbre ? detailsPublication() : undefined}
          confirmText={confirmConfig.type === 'publish' ? t('confirm.publishConfirm') : t('confirm.saveConfirm')}
          type={confirmConfig.type === 'publish' ? 'info' : 'warning'}
        />
        {/* Publication refusée : des éléments produits par l'IA ne sont pas relus */}
        <ConfirmModal
          isOpen={publicationBloquee}
          onClose={() => setPublicationBloquee(false)}
          onConfirm={() => {
            setPublicationBloquee(false);
            if (aValider[0]) handleTOCItemClick(aValider[0]);
          }}
          title={t('aiReview.blockedTitle')}
          message={t('aiReview.blockedMessage', { count: aValider.length })}
          confirmText={t('aiReview.showFirst')}
          cancelText={t('aiReview.close')}
          type="warning"
        />
        {/* Tout valider sans relire : on le demande une fois */}
        <ConfirmModal
          isOpen={confirmerToutValider}
          onClose={() => setConfirmerToutValider(false)}
          onConfirm={() => {
            setConfirmerToutValider(false);
            void validerElements(null, true);
          }}
          title={t('aiReview.validateAllTitle')}
          message={t('aiReview.validateAllMessage', { count: aValider.length })}
          confirmText={t('aiReview.validateAll')}
          cancelText={t('aiReview.close')}
          type="warning"
        />
        {/* Deux personnes ont changé le même élément */}
        <ConfirmModal
          isOpen={!!conflit}
          onClose={() => {
            conflit?.repondre(false);
            setConflit(null);
          }}
          onConfirm={() => {
            conflit?.repondre(true);
            setConflit(null);
          }}
          title="Élément modifié ailleurs"
          message={`« ${conflit?.titre ?? ''} » a été enregistré par quelqu'un d'autre depuis que vous l'avez ouvert. Gardez votre version pour remplacer la sienne, ou prenez la sienne à la place de la vôtre.`}
          confirmText="Garder ma version"
          cancelText="Prendre l'autre version"
          type="warning"
        />
        {/* Un élément que d'autres cours contiennent, avant son premier changement */}
        <AvertissementPartage
          partage={partage}
          estAuteur={estAuteur}
          onChoix={(choix) => {
            partage?.repondre(choix);
            setPartage(null);
            // L'enseignant était en train d'écrire : il reprend là où il était
            editorInstance?.commands.focus();
          }}
        />
        {/* Historique d'un élément, ouvert depuis la table des matières */}
        {historiqueDe && editorInstance && currentCourseId && (
          <HistoriqueElement
            key={historiqueDe.id}
            courseId={currentCourseId}
            elementId={historiqueDe.id}
            titre={historiqueDe.titre}
            schema={editorInstance.schema}
            nombreDeCours={historiqueDe.nombreDeCours}
            estAuteur={estAuteur}
            onClose={() => setHistoriqueDe(null)}
            onRestaurer={(version) => restaurerRevision(historiqueDe.id, version)}
          />
        )}
        {/* Spacer for Navbar at the top */}
        <nav id="navbar" className="h-16 flex-none z-10">
          <Navbar />
        </nav>
        {/* Floating Buttons */}
        <CollabInviteButton
          courseId={currentCourseId}
          courseTitle={courseTitle}
          canInvite={estAuteur}
        />

        {/* Main content area */}
        <div className="flex flex-1 overflow-hidden relative">
          {/* Sidebar for TOC */}
          <aside
            id="sidebar-toc"
            className={`${showSidebar ? 'w-80 max-w-[calc(100vw-7rem)]' : 'w-0 overflow-hidden'
              } flex-none bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transition-all duration-300 ease-in-out absolute inset-y-0 left-0 z-30 lg:relative lg:z-0 print:hidden`}
          >
            <TableOfContents
              items={tocItems}
              onItemClick={handleTOCItemClick}
              onItemRename={handleTOCItemRename}
              onItemDelete={handleTOCItemDelete}
              onAddItem={(type, _title, parentId) => {
                if (!lectureSeule && editorRef.current && parentId) {
                  editorRef.current.handleTOCAction('add', parentId, type);
                }
              }}
              onItemDuplicate={(itemId) => {
                if (!lectureSeule && editorRef.current) {
                  editorRef.current.handleTOCAction('duplicate', itemId);
                }
              }}
              onItemPaste={(targetId, item) => {
                if (!lectureSeule && editorRef.current) {
                  editorRef.current.handleTOCAction('paste', targetId, item);
                }
              }}
              onItemCopy={(item) => {
                if (editorRef.current) {
                  editorRef.current.handleTOCAction('copy', item.id);
                }
                console.log('Item copié dans TOC:', item.title);
              }}
              onItemMove={(itemId, targetId, position) => {
                if (!lectureSeule && editorRef.current) {
                  editorRef.current.handleTOCAction('move', itemId, { targetId, position });
                }
              }}
              partageDe={modeArbre ? (id) => synchroRef.current?.infos(id) ?? null : undefined}
              versionPartage={versionArbre}
              peutChangerVisibilite={estAuteur}
              onItemDetach={modeArbre && !horsOfficiel ? detacherElement : undefined}
              onItemVisibility={modeArbre && !horsOfficiel ? changerVisibilite : undefined}
              onItemHistory={modeArbre && !horsOfficiel ? ouvrirHistorique : undefined}
              onItemValidate={modeArbre && !horsOfficiel ? (id, enfants) => void validerElements(id, enfants) : undefined}
              onDepotBibliotheque={modeArbre && !horsOfficiel && !lectureSeule ? deposerDansSommaire : undefined}
            />
          </aside>

          {/* Toggle Sidebar Button */}
          <button
            id="btn-toggle-toc"
            onClick={() => setShowSidebar(!showSidebar)}
            className={`absolute top-24 z-30 p-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-r-lg shadow-md hover:bg-gray-50 dark:hover:bg-gray-700 transition-all duration-300 ${showSidebar ? 'left-[min(20rem,calc(100vw-7rem))]' : 'left-0'
              }`}
            title={showSidebar ? t('toolbar.hideToc') : t('toolbar.showToc')}
          >
            {showSidebar ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>

          {/* Main Editor Area */}
          <main id="main-editor-container" className="flex-1 flex flex-col min-w-0 bg-gray-100 dark:bg-gray-900 relative z-0 overflow-hidden">
            {modeArbre && infosBranches && (infosBranches.projectId || lectureSeule) && (
              <SelecteurBranche
                infos={infosBranches}
                branche={branche}
                lectureSeule={lectureSeule}
                occupe={changementVersion}
                onChoisir={(id) => void ouvrirVersion(id)}
                onCreer={creerBranche}
                onSupprimer={supprimerBranche}
                onPreparerFusion={async () => !synchroRef.current || synchroRef.current.vider()}
                onFusionDemandee={() => {
                  if (currentCourseId) {
                    BranchesService.forCourse(currentCourseId).then(r => { if (r.data) setInfosBranches(r.data); }).catch(() => undefined);
                  }
                }}
              />
            )}
            {modeArbre && !horsOfficiel && aValider.length > 0 && (
              <div
                id="bandeau-a-valider"
                data-nombre={aValider.length}
                className="flex flex-none flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 print:hidden"
              >
                <BadgeCheck className="h-4 w-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">{t('aiReview.banner', { count: aValider.length })}</span>
                <button
                  id="btn-premier-a-valider"
                  type="button"
                  onClick={() => handleTOCItemClick(aValider[0])}
                  className="rounded-md px-2 py-1 text-xs font-medium hover:bg-amber-100 dark:hover:bg-amber-900/40"
                >
                  {t('aiReview.showFirst')}
                </button>
                <button
                  id="btn-tout-valider"
                  type="button"
                  onClick={() => setConfirmerToutValider(true)}
                  className="rounded-md bg-amber-600 px-2 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  {t('aiReview.validateAll')}
                </button>
              </div>
            )}
            {modeArbre && aValider.length > 0 && (
              // Dans le texte, chaque élément à valider porte une pastille
              <style>{`${aValider.map(c => `.ProseMirror [data-id="${c.replace(/["\\]/g, '')}"]::before`).join(',\n')} {
                content: "${t('aiReview.badge').replace(/["\\]/g, '')}"; position: absolute; top: 6px; right: 8px; z-index: 1;
                font-size: 10px; font-weight: 600; line-height: 16px; padding: 0 6px; border-radius: 9999px;
                background: #fef3c7; color: #92400e; pointer-events: none;
              }`}</style>
            )}
            <MainEditor
              initialContent=""
              onContentChange={handleEditorChange}
              onDepotBibliotheque={ajouterDepuisBibliotheque}
              onEditorReady={(editor) => {
                setEditorInstance(editor);
              }}
              ref={editorRef}
            >
              <CollaborationSync editorInstance={editorInstance} annoncesSeulement={horsOfficiel} />
            </MainEditor>
          </main>

          {/* Resizer Handle */}
          {activePanel && (
            <div
              className={`hidden lg:block w-1.5 cursor-col-resize hover:bg-purple-400 active:bg-purple-600 transition-colors h-full flex-none z-30 ${isResizing ? 'bg-purple-600' : 'bg-gray-100 dark:bg-gray-800'}`}
              onMouseDown={startResizing}
            />
          )}

          {/* RIGHT SECTION - Unified Sidebar + Panel Area */}
          <div className="flex print:hidden relative">
            {/* Main Sidebar - Unified */}
            <div id="right-icon-bar" className="w-16 flex-none bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 flex flex-col items-center py-4 gap-3 z-20">
              <IconButton
                icon={<FaList id="icon-structure" />}
                label={t('panels.structure')}
                panelType="structure"
                colorClass="text-purple-600 dark:text-purple-400"
              />
              <IconButton
                icon={<FaInfo id="icon-info" />}
                label={t('panels.info')}
                panelType="info"
                colorClass="text-blue-600 dark:text-blue-400"
              />
              <IconButton
                icon={<FaEye id="icon-preview" />}
                label={t('panels.pdfPreview')}
                panelType="preview"
                colorClass="text-cyan-600 dark:text-cyan-400"
              />
              <IconButton
                icon={<FaComments id="icon-feedback" />}
                label={t('panels.feedback')}
                panelType="feedback"
                colorClass="text-green-600 dark:text-green-400"
              />
              <IconButton
                icon={<Sparkles className="h-4 w-4" id="icon-recommendations" />}
                label={t('panels.recommendations') || "Recommandations IA"}
                panelType="recommendations"
                colorClass="text-purple-600 dark:text-purple-400"
              />
              {modeArbre && currentCourseId && !horsOfficiel && (
                <button
                  id="btn-historique"
                  onClick={() => togglePanel('history')}
                  className={`relative flex h-12 w-12 items-center justify-center rounded-lg transition-all ${activePanel === 'history'
                    ? 'text-teal-600 dark:text-teal-400 bg-purple-100 dark:bg-purple-900'
                    : 'text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-600 dark:hover:text-gray-300'}`}
                  title="Historique"
                >
                  <History className="h-4 w-4" id="icon-history" />
                </button>
              )}

              <div className="flex-grow" />

              <IconButton
                icon={<FaFolderOpen id="icon-my-courses" />}
                label={t('panels.myCourses')}
                panelType="author"
                colorClass="text-orange-600 dark:text-orange-400"
              />
              <IconButton
                icon={<FaTasks id="icon-exercises" />}
                label={t('panels.exercises')}
                panelType="exercises"
                badge={exercises.length}
                colorClass="text-blue-600 dark:text-blue-400"
                disabled={!currentCourseId}
              />
              <IconButton
                icon={<FaGraduationCap id="icon-grading" />}
                label={t('panels.grading')}
                panelType="grading"
                badge={exerciseStats.pendingGrading}
                colorClass="text-indigo-600 dark:text-indigo-400"
                disabled={!currentCourseId}
              />
              <IconButton
                icon={<FaChalkboardTeacher id="icon-workshops" />}
                label={t('panels.workshops')}
                panelType="worksheet"
                colorClass="text-indigo-600 dark:text-indigo-400"
                disabled={!currentCourseId}
              />
              <IconButton
                icon={<FaCog id="icon-settings" />}
                label={t('panels.properties')}
                panelType="properties"
                colorClass="text-gray-600 dark:text-gray-400"
              />

              <div className="border-t border-gray-100 dark:border-gray-700 w-8 my-2" />

              {/* Bottom Actions */}
              <div ref={quickCreateMenuRef} className="relative">
                <button
                  id="btn-new-course-actions"
                  onClick={() => setIsQuickCreateMenuOpen((prev) => !prev)}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${isQuickCreateMenuOpen
                    ? 'bg-purple-50 text-purple-600 dark:bg-purple-900 dark:text-purple-300'
                    : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                  title="Créer un nouveau cours"
                  aria-label="Créer un nouveau cours"
                  aria-haspopup="menu"
                  aria-expanded={isQuickCreateMenuOpen}
                >
                  <FaPlus className="text-base" />
                </button>

                {isQuickCreateMenuOpen && (
                  <div className="absolute bottom-0 right-full mr-3 w-56 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-2 shadow-xl">
                    <button
                      onClick={handleOpenCreateCourseModal}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    >
                      <FaPlus className="text-purple-600 dark:text-purple-400" />
                      <span>Nouveau cours</span>
                    </button>
                    <button
                      onClick={handleOpenAIGenerateCourseModal}
                      className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    >
                      <Wand2 className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                      <span>Générer avec l&apos;IA</span>
                    </button>
                  </div>
                )}
              </div>
              {modeArbre && currentCourseId && !lectureSeule && (
                <span
                  id="etat-enregistrement"
                  className={`mb-1 text-center text-[10px] font-medium leading-tight ${LIBELLES_SYNCHRO[etatSynchro].couleur}`}
                  title="Le texte s'enregistre seul, élément par élément"
                >
                  {LIBELLES_SYNCHRO[etatSynchro].texte}
                </span>
              )}
              {!lectureSeule && (
              <button
                id="btn-save-course"
                onClick={() => triggerSaveConfirm(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                title={t('toolbar.save')}
              >
                <FaSave className="text-lg" />
              </button>
              )}
              {!horsOfficiel && (
              <button
                id="btn-publish-course"
                onClick={() => triggerSaveConfirm(true)}
                className="relative flex h-10 w-10 items-center justify-center rounded-lg text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900 transition-colors"
                title={t('toolbar.publish')}
              >
                <FaPaperPlane className="text-lg" />
                {publication.etat === 'aPublier' && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-500" />
                )}
              </button>
              )}
              {modeArbre && !horsOfficiel && LIBELLES_PUBLICATION[publication.etat] && (
                <span
                  id="etat-publication"
                  data-etat={publication.etat}
                  className={`text-center text-[10px] font-medium leading-tight ${LIBELLES_PUBLICATION[publication.etat]!.couleur}`}
                  title={LIBELLES_PUBLICATION[publication.etat]!.titre}
                >
                  {LIBELLES_PUBLICATION[publication.etat]!.texte}
                </span>
              )}
            </div>
            {/* Panel Area - Slides based on activePanel */}
            <div
              id="sidebar-structure-panel"
              className={`overflow-y-auto border-l border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 transition-all ease-in-out absolute right-full inset-y-0 z-30 shadow-2xl lg:static lg:shadow-none ${activePanel ? '' : 'w-0 overflow-hidden'
                }`}
              style={{ width: activePanel ? `min(${panelWidth}px, calc(100vw - 4rem))` : '0px', transition: isResizing ? 'none' : 'width 300ms' }}
            >
              {/* PANEL 1: Structure de cours */}
              {activePanel === 'structure' && (modeArbre ? (
                <BibliothequePanel
                  courseId={currentCourseId}
                  onClose={() => setActivePanel(null)}
                  onAjouter={ajouterAuCurseur}
                />
              ) : (
                <StructureDeCours onClose={() => setActivePanel(null)} />
              ))}

              {/* PANEL 1.5: Aperçu PDF */}
              {activePanel === 'preview' && (
                <PdfPreview
                  content={editorInstance?.getJSON()}
                  title={courseTitle}
                  onElementClick={handleTOCItemClick}
                />
              )}

              {/* Historique : versions publiées, et ce que la prochaine publication changera */}
              {activePanel === 'history' && modeArbre && currentCourseId && !horsOfficiel && (
                <HistoriquePanel
                  courseId={currentCourseId}
                  publication={publication}
                  estAuteur={estAuteur}
                  onClose={() => setActivePanel(null)}
                  onPublier={() => triggerSaveConfirm(true)}
                  onRestaurer={restaurerVersion}
                  onAllerA={handleTOCItemClick}
                />
              )}

              {/* PANEL 1.6: Recommandations IA */}
              {activePanel === 'recommendations' && (
                <RecommendationsPanel
                  courseTitle={courseTitle}
                  courseDescription={courseDescription}
                  courseId={currentCourseId}
                  onClose={() => setActivePanel(null)}
                  onImportCourse={(id) => {
                    toast.promise(
                      loadSpecificCourse(id, user?.id || ''),
                      {
                        loading: 'Importation du cours...',
                        success: 'Cours importé avec succès',
                        error: 'Erreur lors de l\'importation'
                      }
                    );
                  }}
                />
              )}

              {/* PANEL 2: Infos */}
              {activePanel === 'info' && (
                <div className="p-4 h-full">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{t('info.panelTitle')}</h2>
                    <button onClick={() => setActivePanel(null)} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                      <FaTimes />
                    </button>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wider">
                        {t('info.courseTitle')}
                      </label>
                      <input
                        type="text"
                        className="w-full text-sm py-2 px-3 border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 rounded outline-none focus:border-purple-500 transition-colors"
                        value={courseTitle}
                        onChange={(e) => setCourseTitle(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wider">
                        {t('info.category')}
                      </label>
                      <select
                        className="w-full text-sm py-2 px-3 border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 rounded outline-none focus:border-purple-500 transition-colors"
                        value={["Informatique", "Mathématiques", "Physique", "Langues"].includes(courseCategory) ? courseCategory : "Autre"}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "Autre") {
                            setCourseCategory("Autre");
                            setCustomCategory("");
                          } else {
                            setCourseCategory(val);
                          }
                        }}
                      >
                        <option value="Informatique">{t('info.categories.computer')}</option>
                        <option value="Mathématiques">{t('info.categories.mathematics')}</option>
                        <option value="Physique">{t('info.categories.physics')}</option>
                        <option value="Langues">{t('info.categories.languages')}</option>
                        <option value="Autre">{t('info.categories.other')}</option>
                      </select>
                    </div>

                    {!["Informatique", "Mathématiques", "Physique", "Langues"].includes(courseCategory) && (
                      <div className="animate-in slide-in-from-top-1 duration-200">
                        <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wider">
                          {t('info.categoryName')}
                        </label>
                        <input
                          type="text"
                          placeholder={t('info.categoryPlaceholder')}
                          className="w-full text-sm py-2 px-3 border-b-2 border-purple-400 bg-purple-50/30 dark:bg-purple-900/10 outline-none focus:border-purple-600 transition-colors"
                          value={courseCategory === "Autre" ? customCategory : courseCategory}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomCategory(val);
                            setCourseCategory(val || "Autre");
                          }}
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wider">
                        {t('info.description')}
                      </label>
                      <textarea
                        rows={4}
                        className="w-full text-sm py-2 px-3 border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 rounded outline-none focus:border-purple-500 transition-colors resize-none"
                        value={courseDescription}
                        onChange={(e) => setCourseDescription(e.target.value)}
                        placeholder={t('info.descriptionPlaceholder')}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wider">
                        {t('info.coverImage')}
                      </label>
                      <ImageUploader
                        usage="cours"
                        currentImageUrl={courseImage}
                        onUploadComplete={(url) => setCourseImage(url)}
                        onUploadError={(err) => toast.error(err)}
                        placeholder={t('info.coverImagePlaceholder')}
                        className="mt-1"
                      />
                    </div>

                    {currentCourseId && (
                      <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                        <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wider">
                          {t('info.courseId')}
                        </div>
                        <div className="text-sm font-mono bg-gray-100 dark:bg-gray-700 p-2 rounded">
                          {currentCourseId}
                        </div>
                      </div>
                    )}

                    <div className="pt-2">
                      <button
                        onClick={() => triggerSaveConfirm(false)}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors shadow-sm"
                      >
                        <FaSave /> {t('info.saveInfos')}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* PANEL 3: Appréciations */}
              {activePanel === 'feedback' && (
                <div className="p-4 h-full">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{t('feedback.panelTitle')}</h2>
                    <button onClick={() => setActivePanel(null)} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                      <FaTimes />
                    </button>
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-300">
                    <div className="text-center py-8">
                      <FaComments className="text-4xl text-gray-400 dark:text-gray-600 mx-auto mb-4" />
                      <p className="text-gray-500">{t('feedback.comingSoon')}</p>
                      <p className="text-xs text-gray-400 mt-2">{t('feedback.comingSoonDetail')}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* PANEL 4: Mes Cours */}
              {activePanel === 'author' && (
                <MyCoursesPanel
                  onClose={() => setActivePanel(null)}
                  onLoadCourse={async (course) => {
                    if (!user?.id || !course.id) return;
                    await loadSpecificCourse(course.id, user.id);
                    setCustomCategory(["Informatique", "Mathématiques", "Physique", "Langues"].includes(course.category || "") ? "" : (course.category || ""));
                    setTimeout(() => refreshTOC(), 100);
                  }}
                />
              )}

              {/* PANEL 5: Travaux Dirigés */}
              {activePanel === 'worksheet' && (
                <CollaboratorsPanel
                  courseId={currentCourseId}
                  owner={{
                    name: [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email,
                    email: user?.email,
                    image: user?.photoUrl,
                  }}
                  onClose={() => setActivePanel(null)}
                />
              )}

              {/* PANEL 6: Propriétés */}
              {activePanel === 'properties' && (() => {
                const plainText = editorInstance?.getText() ?? '';
                const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;
                const charCount = plainText.length;
                const readingMinutes = Math.max(1, Math.round(wordCount / 200));
                const rows: { label: string; value: React.ReactNode }[] = [
                  { label: 'Identifiant', value: currentCourseId ?? '— (non enregistré)' },
                  { label: 'Titre', value: courseTitle || '—' },
                  { label: 'Catégorie', value: courseCategory || '—' },
                  { label: 'Éléments (plan)', value: tocItems?.length ?? 0 },
                  { label: 'Mots', value: wordCount.toLocaleString('fr-FR') },
                  { label: 'Caractères', value: charCount.toLocaleString('fr-FR') },
                  { label: 'Lecture estimée', value: `~${readingMinutes} min` },
                  {
                    label: 'Enregistrement',
                    value: modeArbre === null ? '—' : modeArbre ? 'Élément par élément' : 'Cours entier (serveur PostgreSQL)',
                  },
                ];
                return (
                  <div className="flex h-full flex-col">
                    <div className="mb-4 flex items-center justify-between p-4 pb-0">
                      <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{t('properties.panelTitle')}</h2>
                      <button onClick={() => setActivePanel(null)} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                        <FaTimes />
                      </button>
                    </div>
                    <div className="flex-1 overflow-y-auto px-4 pb-4">
                      <div className="rounded-lg border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700">
                        {rows.map((row) => (
                          <div key={row.label} className="flex items-center justify-between gap-3 px-3 py-2.5">
                            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{row.label}</span>
                            <span className="text-sm font-medium text-gray-900 dark:text-white text-right truncate max-w-[55%]">{row.value}</span>
                          </div>
                        ))}
                      </div>
                      {courseDescription && (
                        <div className="mt-4">
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">Description</p>
                          <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-300">{courseDescription}</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* PANEL 7: Gestion des exercices */}
              {activePanel === 'exercises' && (
                <div className="h-full flex flex-col">
                  <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex justify-between items-center mb-4">
                      <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                        <FaTasks /> {t('exercises.panelTitle')}
                      </h2>
                      <button
                        onClick={() => setActivePanel(null)}
                        className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                      >
                        <FaTimes />
                      </button>
                    </div>

                    {modeArbre && (publication.etat === 'aJour' || publication.etat === 'aPublier') && (
                      <p id="avis-exercices-publication" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
                        Les étudiants voient un exercice nouveau ou modifié après la prochaine publication du cours.
                        Une suppression se voit tout de suite.
                      </p>
                    )}

                    {!currentCourseId ? (
                      <div className="text-center py-8">
                        <BookOpen className="text-4xl text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600 dark:text-gray-300 mb-4">
                          {t('exercises.noCourse')}
                        </p>
                      </div>
                    ) : editingExercise ? (
                      <div className="flex-1 overflow-y-auto">
                        {/* Exercise Editor Component */}
                        <div className="p-2">
                          <h3 className="font-medium mb-4 dark:text-white">
                            {editingExercise.id ? t('exercises.editTitle') : t('exercises.newTitle')}
                          </h3>

                          <div className="space-y-4">
                            <div>
                              <label className="block text-xs font-medium mb-1 dark:text-gray-300">
                                {t('exercises.titleLabel')}
                              </label>
                              <input
                                type="text"
                                value={editingExercise.title}
                                onChange={(e) => setEditingExercise({ ...editingExercise, title: e.target.value })}
                                className="w-full px-3 py-2 border rounded dark:bg-gray-700 dark:border-gray-600"
                                placeholder={t('exercises.titlePlaceholder')}
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-medium mb-1 dark:text-gray-300">
                                {t('exercises.descLabel')}
                              </label>
                              <textarea
                                value={editingExercise.description}
                                onChange={(e) => setEditingExercise({ ...editingExercise, description: e.target.value })}
                                className="w-full px-3 py-2 border rounded dark:bg-gray-700 dark:border-gray-600"
                                rows={3}
                                placeholder={t('exercises.descPlaceholder')}
                              />
                            </div>

                            <div className="flex gap-4">
                              <div className="flex-1">
                                <label className="block text-xs font-medium mb-1 dark:text-gray-300">
                                  {t('exercises.maxScore')}
                                </label>
                                <input
                                  type="number"
                                  value={editingExercise.maxScore}
                                  onChange={(e) => setEditingExercise({ ...editingExercise, maxScore: parseInt(e.target.value) })}
                                  className="w-full px-3 py-2 border rounded dark:bg-gray-700 dark:border-gray-600"
                                />
                              </div>

                              <div className="flex-1">
                                <label className="block text-xs font-medium mb-1 dark:text-gray-300">
                                  {t('exercises.status')}
                                </label>
                                <select
                                  value={editingExercise.status}
                                  onChange={(e) => setEditingExercise({ ...editingExercise, status: e.target.value as any })}
                                  className="w-full px-3 py-2 border rounded dark:bg-gray-700 dark:border-gray-600"
                                >
                                  <option value="DRAFT">{t('exercises.draft')}</option>
                                  <option value="PUBLISHED">{t('exercises.published')}</option>
                                </select>
                              </div>
                            </div>

                            <div className="flex gap-2 pt-4">
                              <button
                                onClick={() => setEditingExercise(null)}
                                className="flex-1 px-4 py-2 border rounded dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                              >
                                {t('exercises.cancel')}
                              </button>
                              <button
                                onClick={() => handleSaveExercise(editingExercise)}
                                className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                              >
                                {editingExercise.id ? t('exercises.update') : t('exercises.create')}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="mb-4 grid grid-cols-3 gap-2">
                          <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded text-center">
                            <div className="text-lg font-bold">{exerciseStats.total}</div>
                            <div className="text-xs text-gray-600 dark:text-gray-400">Exercices</div>
                          </div>
                          <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded text-center">
                            <div className="text-lg font-bold">{exerciseStats.published}</div>
                            <div className="text-xs text-gray-600 dark:text-gray-400">Publiés</div>
                          </div>
                          <div className="bg-orange-50 dark:bg-orange-900/20 p-3 rounded text-center">
                            <div className="text-lg font-bold">{exerciseStats.pendingGrading}</div>
                            <div className="text-xs text-gray-600 dark:text-gray-400">À corriger</div>
                          </div>
                        </div>

                        <button
                          onClick={handleCreateExercise}
                          className="w-full mb-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 flex items-center justify-center gap-2"
                        >
                          <FaPlus /> {t('exercises.newExercise')}
                        </button>

                        {exerciseLoading ? (
                          null
                        ) : exercises.length === 0 ? (
                          <div className="text-center py-8">
                            <FaFileAlt className="text-4xl text-gray-400 mx-auto mb-4" />
                            <p className="text-gray-600 dark:text-gray-300">
                              Aucun exercice pour ce cours
                            </p>
                            <p className="text-sm text-gray-500 mt-1">
                              Créez votre premier exercice
                            </p>
                          </div>
                        ) : (
                          <div className="flex-1 overflow-y-auto">
                            <div className="space-y-2">
                              {exercises.map((exercise) => (
                                <div
                                  key={exercise.id}
                                  className="p-3 border rounded dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700"
                                >
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <h4 className="font-medium dark:text-white">{exercise.title}</h4>
                                      <p className="text-xs text-gray-500 truncate">
                                        {exercise.description || t('exercises.noDescription')}
                                      </p>
                                      <div className="flex items-center gap-2 mt-1">
                                        <span className={`text-xs px-2 py-1 rounded-full ${exercise.status === 'PUBLISHED'
                                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                                          : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                                          }`}>
                                          {exercise.status === 'PUBLISHED' ? 'Publié' : 'Brouillon'}
                                        </span>
                                        <span className="text-xs text-gray-500">
                                          {t('exercises.deadline')}: {exercise.dueDate ? new Date(exercise.dueDate).toLocaleDateString() : t('exercises.deadlineNone')}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="flex gap-1">
                                      <button
                                        onClick={() => handleEditExercise(exercise)}
                                        className="p-1 text-blue-500 hover:text-blue-700"
                                        title="Modifier"
                                      >
                                        <FaEye />
                                      </button>
                                      <button
                                        onClick={() => handleDeleteExercise(exercise.id)}
                                        className="p-1 text-red-500 hover:text-red-700"
                                        title="Supprimer"
                                      >
                                        <FaTimes />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* PANEL 8: Correction des exercices */}
              {activePanel === 'grading' && (
                <div className="h-full flex flex-col">
                  <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex justify-between items-center mb-4">
                      <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                        <CheckSquare size={16} /> {t('gradingPanel.panelTitle')}
                      </h2>
                      <button
                        onClick={() => setActivePanel(null)}
                        className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                      >
                        <FaTimes />
                      </button>
                    </div>

                    {!currentCourseId ? (
                      <div className="text-center py-8">
                        <BookOpen className="text-4xl text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600 dark:text-gray-300 mb-4">
                          {t('gradingPanel.noCourse')}
                        </p>
                      </div>
                    ) : (
                      <>
                        {selectedExercise ? (
                          <div className="flex-1 overflow-y-auto">
                            {/* Grading Interface */}
                            <div className="p-2">
                              <div className="flex justify-between items-center mb-4">
                                <h3 className="font-medium dark:text-white">
                                  {selectedExercise.title}
                                </h3>
                                <button
                                  onClick={() => setSelectedExercise(null)}
                                  className="text-sm text-gray-500 hover:text-gray-700"
                                >
                                  {t('gradingPanel.back')}
                                </button>
                              </div>

                              {gradingLoading ? (
                                null
                              ) : submissions.length === 0 ? (
                                <div className="text-center py-8">
                                  <FaList className="text-4xl text-gray-400 mx-auto mb-4" />
                                  <p className="text-gray-600 dark:text-gray-300">
                                    Aucune soumission pour cet exercice
                                  </p>
                                </div>
                              ) : (
                                <div className="space-y-3">
                                  {submissions.map((submission) => (
                                    <div
                                      key={submission.id}
                                      className="p-3 border rounded dark:border-gray-700"
                                    >
                                      <div className="flex justify-between items-start mb-2">
                                        <div>
                                          <h4 className="font-medium dark:text-white">
                                            {submission.studentName}
                                          </h4>
                                          <p className="text-xs text-gray-500">
                                            {t('gradingPanel.submittedOn')} {new Date(submission.submittedAt).toLocaleDateString()}
                                          </p>
                                        </div>
                                        <span className={`text-sm font-medium ${submission.graded
                                          ? 'text-green-600 dark:text-green-400'
                                          : 'text-orange-600 dark:text-orange-400'
                                          }`}>
                                          {submission.graded ? `${submission.score}/${submission.maxScore}` : 'À noter'}
                                        </span>
                                      </div>

                                      {!submission.graded && (
                                        <div className="mt-2">
                                          <div className="flex gap-2 mb-2">
                                            <input
                                              type="number"
                                              min="0"
                                              max={submission.maxScore}
                                              defaultValue={0}
                                              className="flex-1 px-2 py-1 border rounded dark:bg-gray-700 dark:border-gray-600"
                                              placeholder="Note"
                                            />
                                            <button
                                              onClick={() => {
                                                const scoreInput = document.querySelector(`input[type="number"]`) as HTMLInputElement;
                                                if (scoreInput) {
                                                  handleGradeSubmission(
                                                    submission.id,
                                                    parseInt(scoreInput.value),
                                                    'Bon travail'
                                                  );
                                                }
                                              }}
                                              className="px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700"
                                            >
                                              Noter
                                            </button>
                                          </div>
                                        </div>
                                      )}

                                      {submission.feedback && (
                                        <div className="mt-2 p-2 bg-gray-50 dark:bg-gray-700 rounded">
                                          <p className="text-sm text-gray-600 dark:text-gray-300">
                                            {submission.feedback}
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
                              {t('gradingPanel.selectExercise')}
                            </p>

                            {exerciseLoading ? (
                              null
                            ) : exercises.length === 0 ? (
                              <div className="text-center py-8">
                                <FaFileAlt className="text-4xl text-gray-400 mx-auto mb-4" />
                                <p className="text-gray-600 dark:text-gray-300">
                                  Aucun exercice à corriger
                                </p>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                {exercises
                                  .filter(ex => ex.status === 'PUBLISHED')
                                  .map((exercise) => (
                                    <button
                                      key={exercise.id}
                                      onClick={() => setSelectedExercise(exercise)}
                                      className="w-full p-3 border rounded dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 text-left"
                                    >
                                      <div className="flex justify-between items-center">
                                        <div>
                                          <h4 className="font-medium dark:text-white">{exercise.title}</h4>
                                          <p className="text-xs text-gray-500">
                                            {t('exercises.deadline')}: {exercise.dueDate ? new Date(exercise.dueDate).toLocaleDateString() : 'Non définie'}
                                          </p>
                                        </div>
                                        <div className="text-right">
                                          <div className="text-sm font-medium">
                                            {exercise.submissionCount || 0} soumissions
                                          </div>
                                          <div className="text-xs text-gray-500">
                                            {exercise.averageScore ? `Moyenne: ${exercise.averageScore}/${exercise.maxScore}` : 'Pas encore noté'}
                                          </div>
                                        </div>
                                      </div>
                                    </button>
                                  ))}
                              </div>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
    </CollaborationProvider>
  );
};

export default EditorLayout;
