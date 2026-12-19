import type { JSONContent } from '@tiptap/core';
import { CourseData } from '@/types/course';
import type { CourseTree } from '@/lib/services/CourseTreeService';
import { arbreVersDocument, depuisAncienFormat } from './arbreEditeur';
import { documentVersParties } from './lectureCours';

export { extractTextFromContent } from './lectureCours';

/**
 * Le cours pour le lecteur, le PDF et Word (CourseData), à partir de ce que rend l'API : les compteurs, l'auteur et
 * l'image viennent de apiCourse ; le texte, du document de l'éditeur.
 */
const versCourseData = (apiCourse: any, document: JSONContent | null): CourseData => {
    const titre = String(apiCourse.title ?? '').trim();
    return {
        id: apiCourse.id || 0,
        title: titre && titre !== 'Nouveau cours' ? apiCourse.title : (titre || "Titre non disponible"),
        category: apiCourse.category || "Formation",
        image: apiCourse.coverImage || apiCourse.image || "/images/Capture2.png",
        viewCount: apiCourse.viewCount || 0,
        likeCount: apiCourse.likeCount || 0,
        downloadCount: apiCourse.downloadCount || 0,
        author: {
            id: apiCourse.author?.id,
            name: apiCourse.author
                ? (apiCourse.author.name || `${apiCourse.author.firstName || ''} ${apiCourse.author.lastName || ''}`.trim() || "Auteur inconnu")
                : "Auteur inconnu",
            image: apiCourse.author?.image || apiCourse.author?.photoUrl || "",
            designation: apiCourse.author?.designation
        },
        introduction: apiCourse.description?.toString().trim() ? apiCourse.description : "",
        conclusion: "",
        learningObjectives: [],
        sections: documentVersParties(document),
    };
};

/**
 * @param apiCourse le cours rendu par l'API, avec son texte dans content
 * @param format « ancien » pour le contenu du cours entier lu dans l'API (quatre niveaux, « section » pour la partie) ;
 *               « editeur » pour le document de l'éditeur, qui a six niveaux facultatifs
 */
export function transformTiptapToCourseData(apiCourse: any, format: 'ancien' | 'editeur' = 'ancien'): CourseData {
    let brut = apiCourse.content;
    if (typeof brut === 'string') {
        try {
            brut = JSON.parse(brut);
        } catch {
            brut = null;
        }
    }
    const document = brut && typeof brut === 'object' && !Array.isArray(brut)
        ? (format === 'editeur' ? brut : depuisAncienFormat(brut)) as JSONContent
        : null;
    return versCourseData(apiCourse, document);
}

/**
 * Le cours lu élément par élément (GET /courses/{id}/tree). Le titre et la description sont ceux de l'arbre, donc
 * de la version lue.
 *
 * @param meta le cours rendu par l'API, sans son texte : compteurs, auteur, image
 */
export function arbreVersCourseData(arbre: CourseTree, meta: any): CourseData {
    return versCourseData({ ...meta, title: arbre.title, description: arbre.description, category: arbre.category ?? meta?.category },
        arbreVersDocument(arbre));
}
