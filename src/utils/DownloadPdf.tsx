// src/utils/DownloadPdf.tsx
import type { CourseData } from '@/types/course';

/** Nom de fichier sans caractère refusé par les systèmes de fichiers. */
export const nomDeFichier = (titre: string, extension: string) =>
    `Cours_${(titre || 'Sans_titre').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '_')}.${extension}`;

/** Télécharge le cours en PDF. La mise en page est dans utils/export/CoursPdf.tsx, chargé seulement ici. */
export const downloadCourseAsPDF = async (courseData: CourseData, orientation: 'p' | 'l' = 'p', locale?: string): Promise<boolean> => {
    try {
        const { coursEnPdf } = await import('./export/CoursPdf');
        const blob = await coursEnPdf(courseData, orientation, locale);
        const url = URL.createObjectURL(blob);
        const lien = document.createElement('a');
        lien.href = url;
        lien.download = nomDeFichier(courseData.title, 'pdf');
        document.body.appendChild(lien);
        lien.click();
        lien.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        return true;
    } catch (error) {
        console.error('Erreur lors de la génération du PDF:', error);
        return false;
    }
};
