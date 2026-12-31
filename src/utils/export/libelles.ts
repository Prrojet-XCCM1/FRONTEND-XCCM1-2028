/** Les mots que les exports (PDF, Word) ajoutent au cours, dans les deux langues du site. */
export const LIBELLES_EXPORT = {
    fr: {
        langue: 'fr',
        formatDate: 'fr-FR',
        partie: 'PARTIE',
        chapitre: 'Chapitre',
        sommaire: 'TABLE DES MATIÈRES',
        introduction: 'INTRODUCTION',
        conclusion: 'Conclusion',
        objectifs: "Objectifs d'apprentissage",
        exercice: 'EXERCICE',
        exerciceSansTitre: 'Application',
        auteur: 'Auteur',
        categorie: 'Catégorie',
        categorieParDefaut: 'Formation',
        genereLe: (date: string) => `Document généré le ${date}`,
        page: (n: number, total: number) => `Page ${n} sur ${total}`,
        /** « Auteur : X » : une espace avant les deux-points en français. */
        etiquette: (libelle: string, valeur: string) => `${libelle} : ${valeur}`,
    },
    en: {
        langue: 'en',
        formatDate: 'en-US',
        partie: 'PART',
        chapitre: 'Chapter',
        sommaire: 'TABLE OF CONTENTS',
        introduction: 'INTRODUCTION',
        conclusion: 'Conclusion',
        objectifs: 'Learning objectives',
        exercice: 'EXERCISE',
        exerciceSansTitre: 'Practice',
        auteur: 'Author',
        categorie: 'Category',
        categorieParDefaut: 'Training',
        genereLe: (date: string) => `Document generated on ${date}`,
        page: (n: number, total: number) => `Page ${n} of ${total}`,
        etiquette: (libelle: string, valeur: string) => `${libelle}: ${valeur}`,
    },
};

export type LibellesExport = typeof LIBELLES_EXPORT.fr;

/** Les libellés de la langue de la page ; le français pour toute autre valeur. */
export const libellesExport = (locale?: string): LibellesExport =>
    locale === 'en' ? LIBELLES_EXPORT.en : LIBELLES_EXPORT.fr;

let courants: LibellesExport = LIBELLES_EXPORT.fr;

/** Les libellés de l'export Word en cours ; il est construit d'un seul tenant, sans attente. */
export const libellesCourants = () => courants;

/** Construit un export Word avec ces libellés, puis remet les précédents. */
export const avecLibelles = <T,>(libelles: LibellesExport, construire: () => T): T => {
    const avant = courants;
    courants = libelles;
    try {
        return construire();
    } finally {
        courants = avant;
    }
};
