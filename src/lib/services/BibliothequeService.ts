import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';
import type { TreeElementType } from './CourseTreeService';

/** D'où viennent les éléments : les siens, ceux que les autres enseignants montrent, ceux de XCSM. */
export type Provenance = 'MINE' | 'TEACHERS' | 'XCSM';

export type Visibilite = 'PRIVE' | 'ETABLISSEMENT' | 'PUBLIC';

/** Un élément de la bibliothèque (LibraryElementResponse). */
export interface ElementBibliotheque {
    /** Clé « noeud::… », ou « exercice::12 » pour un exercice. */
    id: string;
    type: TreeElementType;
    title: string;
    introduction?: string;
    /** Absent pour un exercice. */
    visibility?: Visibilite;
    source?: string;
    version: number;
    /** Absent pour XCSM, et pour un enfant. */
    author?: { id?: string; name?: string; image?: string };
    /** Nombre de ses cours qui le contiennent : seulement pour ses propres éléments. */
    courseCount?: number;
    /** Texte au format de l'éditeur. Absent dans une liste. */
    content?: any[];
    /** Absent dans une liste. */
    children?: ElementBibliotheque[];
}

/** Un document décomposé par XCSM, dans son dernier envoi (XcsmDocumentResponse). */
export interface DocumentXcsm {
    /** L'import dont viennent ses éléments. */
    id: string;
    title?: string;
    fileName?: string;
    /** XCSM, ou XCSM_SIMULE pour le service de remplacement. */
    source?: string;
    elementCount: number;
    importedAt?: string;
    /** Ses éléments sans parent, dans l'ordre, sans leurs enfants : on l'ajoute à un cours par eux. */
    roots: ElementBibliotheque[];
}

export interface ElementDetache {
    /** Clé de la copie dans ce cours. */
    id: string;
    /** Ancienne clé → nouvelle, pour l'élément, ce qui le contient et ce qu'il contient. */
    copies: Record<string, string>;
}

/**
 * Bibliothèque d'éléments et partage entre cours (CourseSharingController). Avec un serveur PostgreSQL, la liste est
 * vide et le reste répond 501.
 */
export class BibliothequeService {
    /** Une page d'éléments, par titre. Sans niveau : tous ; sans recherche : tous. */
    public static liste(source: Provenance, niveau?: TreeElementType | null, recherche?: string, page = 0, taille = 30)
        : CancelablePromise<ApiData<ElementBibliotheque[]>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/library/elements',
            query: {
                source,
                ...(niveau ? { type: niveau } : {}),
                ...(recherche?.trim() ? { q: recherche.trim() } : {}),
                page,
                size: taille,
            },
        });
    }

    /** Documents décomposés par XCSM, du plus récemment importé au plus ancien. Recherche dans le titre et le fichier. */
    public static documentsXcsm(recherche?: string, page = 0, taille = 30): CancelablePromise<ApiData<DocumentXcsm[]>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/library/xcsm-documents',
            query: { ...(recherche?.trim() ? { q: recherche.trim() } : {}), page, size: taille },
        });
    }

    /** Un élément, avec son texte et tout ce qu'il contient. */
    public static element(id: string): CancelablePromise<ApiData<ElementBibliotheque>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/library/elements/{id}',
            path: { id },
        });
    }

    /**
     * Ajoute un élément au cours : le même, s'il est à l'auteur du cours ; sinon une copie. Il va à la fin de parentId,
     * ou devant beforeId, ou à la fin du cours.
     */
    public static ajouter(courseId: number, elementId: string, parentId: string | null, beforeId: string | null)
        : CancelablePromise<ApiData<unknown>> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/courses/{courseId}/elements',
            path: { courseId },
            body: { elementId, parentId, beforeId },
            mediaType: 'application/json',
        });
    }

    /** Donne au cours sa propre copie d'un élément partagé avec d'autres cours. */
    public static detacher(courseId: number, elementId: string): CancelablePromise<ApiData<ElementDetache>> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/courses/{courseId}/elements/{elementId}/detach',
            path: { courseId, elementId },
        });
    }

    /** Qui voit l'élément, et tout ce qu'il contient, dans la bibliothèque. Auteur du cours seulement. */
    public static visibilite(courseId: number, elementId: string, visibilite: Visibilite)
        : CancelablePromise<ApiData<null>> {
        return __request(OpenAPI, {
            method: 'PATCH',
            url: '/courses/{courseId}/elements/{elementId}/visibility',
            path: { courseId, elementId },
            query: { visibility: visibilite },
        });
    }
}
