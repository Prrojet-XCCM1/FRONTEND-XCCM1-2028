import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';

/** Type d'un élément, comme le modèle. */
export type TreeElementType = 'PARTIE' | 'CHAPITRE' | 'SECTION' | 'PARAGRAPHE' | 'NOTION' | 'EXERCICE';

/** Dans une branche : élément créé, changé, ou changé alors que la version officielle a changé depuis la copie. */
export type EtatBranche = 'NEW' | 'MODIFIED' | 'CONFLICT';

/** Un élément du cours, avec ses enfants (CourseTreeResponse.Element). */
export interface TreeElement {
    /** Clé : « noeud::… » ou « exercice::12 ». */
    id: string;
    type: TreeElementType;
    title: string;
    introduction?: string;
    /** Texte au format de l'éditeur ; pour un exercice, son énoncé. */
    content?: any[];
    /** À renvoyer avec une modification : le serveur refuse (409) si l'élément a changé depuis. */
    version: number;
    /** VALIDE ou A_VALIDER (brouillon seulement). */
    status?: string;
    source?: string;
    visibility?: string;
    /** Nombre de cours qui contiennent cet élément (brouillon seulement). */
    courseCount?: number;
    /** Exercice du cours entier : il n'est pas dans le texte. */
    courseLevel?: boolean;
    exerciseType?: string;
    maxScore?: number;
    children?: TreeElement[];
    /**
     * Dans une branche seulement, pour un élément qu'elle a changé : NEW (créé dans la branche), MODIFIED (copié, la
     * version officielle n'a pas changé depuis) ou CONFLICT (la version officielle a changé depuis la copie).
     */
    branchState?: EtatBranche;
}

/** Résultat d'une validation d'éléments produits par l'IA. */
export interface ValidationResult {
    /** Éléments que cette demande a validés. */
    validated: number;
    /** Éléments du cours encore à valider : tant qu'il en reste, le cours ne se publie pas. */
    remaining: number;
}

export interface CourseTree {
    id: number;
    title: string;
    description?: string;
    category?: string;
    status: string;
    /** Vrai pour le brouillon, faux pour la version publiée. */
    draft: boolean;
    publishedVersion?: number;
    elements: TreeElement[];
}

export interface ElementSaved {
    element: TreeElement;
    /**
     * Copies faites à la place d'éléments partagés : ancienne clé → nouvelle. Arrive quand un collaborateur modifie
     * un élément qu'un autre cours utilise aussi.
     */
    copies: Record<string, string>;
}

export interface ElementCreated {
    id: string;
    course: CourseTree;
}

/** Où placer un élément : à la fin de parentId (null : la racine du cours), ou devant beforeId. */
export interface Place {
    parentId?: string | null;
    beforeId?: string | null;
}

/** Une branche du projet du cours (?branch=7), ou rien pour la version officielle. */
const dans = (branch?: number | null) => (branch ? { branch } : undefined);

/**
 * Le cours élément par élément. Avec branch, le cours tel qu'une branche de son projet le voit : seul son auteur y
 * écrit, et rien n'y change la version officielle. Ces routes n'existent que si le serveur garde les cours dans Couchbase : sinon elles
 * répondent 501, et l'éditeur envoie le cours entier comme avant.
 */
export class CourseTreeService {
    public static tree(courseId: number, published = false, branch?: number | null): CancelablePromise<ApiData<CourseTree>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/courses/{courseId}/tree',
            path: { courseId },
            query: published ? { published: true } : dans(branch),
        });
    }

    public static element(courseId: number, elementId: string, branch?: number | null): CancelablePromise<ApiData<TreeElement>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/courses/{courseId}/elements/{elementId}',
            path: { courseId, elementId },
            query: dans(branch),
        });
    }

    /**
     * @param introduction absente : inchangée ; vide : effacée
     * @param content      absent : inchangé
     */
    public static update(courseId: number, elementId: string, body: {
        version: number; title: string; introduction?: string; content?: any[];
    }, branch?: number | null): CancelablePromise<ApiData<ElementSaved>> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/courses/{courseId}/elements/{elementId}',
            path: { courseId, elementId },
            query: dans(branch),
            body,
            mediaType: 'application/json',
        });
    }

    public static create(courseId: number, body: { type: TreeElementType; title: string } & Place, branch?: number | null)
        : CancelablePromise<ApiData<ElementCreated>> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/courses/{courseId}/elements/new',
            path: { courseId },
            query: dans(branch),
            body,
            mediaType: 'application/json',
        });
    }

    public static move(courseId: number, elementId: string, place: Place, branch?: number | null): CancelablePromise<ApiData<CourseTree>> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/courses/{courseId}/elements/{elementId}/move',
            path: { courseId, elementId },
            query: dans(branch),
            body: place,
            mediaType: 'application/json',
        });
    }

    /** Retire l'élément et ce qu'il contient de ce cours ; les autres cours qui l'ont le gardent. */
    public static remove(courseId: number, elementId: string, branch?: number | null): CancelablePromise<ApiData<CourseTree>> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/courses/{courseId}/elements/{elementId}',
            path: { courseId, elementId },
            query: dans(branch),
        });
    }

    /** Marque relu un élément produit par l'IA ; avec children, aussi ce qu'il contient. Version officielle seulement. */
    public static validate(courseId: number, elementId: string, children = false): CancelablePromise<ApiData<ValidationResult>> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/courses/{courseId}/elements/{elementId}/validate',
            path: { courseId, elementId },
            query: { children },
        });
    }

    /** Marque relus tous les éléments du cours produits par l'IA. */
    public static validateAll(courseId: number): CancelablePromise<ApiData<ValidationResult>> {
        return __request(OpenAPI, { method: 'POST', url: '/courses/{courseId}/validate', path: { courseId } });
    }
}
