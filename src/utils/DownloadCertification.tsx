// src/utils/DownloadCertification.tsx
import jsPDF from 'jspdf';
import { CourseData } from '@/types/course';

/** Les textes du certificat, dans les deux langues du site. */
const TEXTES = {
  fr: {
    platform: "PLATEFORME D'APPRENTISSAGE NUMÉRIQUE",
    title: 'Certificat de réussite',
    awardedTo: 'Ce certificat est fièrement décerné à',
    forCompleting: 'Pour avoir complété avec succès le cours',
    congrats: (titre: string) => `Cher étudiant, chère étudiante, vous avez complété le cours "${titre}" avec brio. Vos efforts et votre persévérance vous ont permis d'acquérir de nouvelles compétences précieuses pour votre avenir professionnel.`,
    skills: 'Compétences acquises :',
    certified: 'CERTIFIÉ',
    trainer: 'Formateur',
    direction: 'Direction XCCM',
    pedagogy: 'Direction pédagogique',
    issuedOn: (date: string) => `Délivré le ${date}`,
    file: 'Certification',
  },
  en: {
    platform: 'DIGITAL LEARNING PLATFORM',
    title: 'Certificate of Achievement',
    awardedTo: 'This certificate is proudly awarded to',
    forCompleting: 'For successfully completing the course',
    congrats: (titre: string) => `Dear student, you have completed the course "${titre}" with distinction. Your effort and perseverance have given you valuable new skills for your professional future.`,
    skills: 'Skills acquired:',
    certified: 'CERTIFIED',
    trainer: 'Instructor',
    direction: 'XCCM Management',
    pedagogy: 'Academic Direction',
    issuedOn: (date: string) => `Issued on ${date}`,
    file: 'Certificate',
  },
};

export const downloadCertificationPDF = async (courseData: CourseData, studentName: string, locale: string = 'fr'): Promise<boolean> => {
  const tx = locale === 'en' ? TEXTES.en : TEXTES.fr;
  try {
    const doc = new jsPDF('l', 'pt', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // Palette de couleurs premium
    const colors: { [key: string]: [number, number, number] } = {
      gold: [197, 168, 126],    // Or étouffé
      deepBlue: [30, 58, 138],  // Bleu marine
      darkGray: [55, 65, 81],   // Gris foncé
      lightGray: [209, 213, 219], // Gris clair
      white: [255, 255, 255]
    };

    // 1. Bordure décorative double
    doc.setDrawColor(...colors.gold);
    doc.setLineWidth(4);
    doc.roundedRect(30, 30, pageWidth - 60, pageHeight - 60, 10, 10, 'S');
    
    doc.setLineWidth(1);
    doc.roundedRect(40, 40, pageWidth - 80, pageHeight - 80, 8, 8, 'S');

    // Coins décoratifs
    const drawCorner = (x: number, y: number, rot: number) => {
      doc.saveGraphicsState();
      // Simuler des motifs de coins
      doc.setLineWidth(2);
      doc.line(x, y, x + (rot > 0 ? -30 : 30), y);
      doc.line(x, y, x, y + (rot > 0 ? -30 : 30));
      doc.restoreGraphicsState();
    };

    // 2. En-tête XCCM
    doc.setTextColor(...colors.deepBlue);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.text("XCCM", pageWidth / 2, 80, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(tx.platform, pageWidth / 2, 95, { align: 'center' });

    // 3. Titre Principal
    doc.setFontSize(42);
    doc.setFont("times", "italic");
    doc.setTextColor(...colors.gold);
    doc.text(tx.title, pageWidth / 2, 160, { align: 'center' });

    // 4. Contenu personnalisé
    doc.setTextColor(...colors.darkGray);
    doc.setFontSize(16);
    doc.setFont("helvetica", "normal");
    doc.text(tx.awardedTo, pageWidth / 2, 210, { align: 'center' });

    doc.setFontSize(28);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...colors.deepBlue);
    doc.text(studentName.toUpperCase(), pageWidth / 2, 250, { align: 'center' });

    // Ligne décorative sous le nom
    doc.setDrawColor(...colors.gold);
    doc.setLineWidth(1);
    doc.line(pageWidth / 2 - 150, 260, pageWidth / 2 + 150, 260);

    doc.setFontSize(16);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...colors.darkGray);
    doc.text(tx.forCompleting, pageWidth / 2, 300, { align: 'center' });

    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...colors.deepBlue);
    const courseTitleLines = doc.splitTextToSize(courseData.title, pageWidth - 200);
    doc.text(courseTitleLines, pageWidth / 2, 335, { align: 'center' });

    // Message de félicitations
    doc.setFontSize(12);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(...colors.darkGray);
    const congratsMsg = tx.congrats(courseData.title);
    const wrappedMsg = doc.splitTextToSize(congratsMsg, pageWidth - 250);
    doc.text(wrappedMsg, pageWidth / 2, 385, { align: 'center' });

    // 5. Section Compétences (Learning Objectives)
    if (courseData.learningObjectives && courseData.learningObjectives.length > 0) {
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text(tx.skills, 100, 440);
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      const skills = courseData.learningObjectives.slice(0, 4).map(s => `• ${s}`);
      doc.text(skills, 100, 460);
    }

    // 6. Badge Stylisé
    const badgeX = pageWidth - 150;
    const badgeY = 460;
    
    // Cercle extérieur dentelé (simplifié par cercles concentriques)
    doc.setDrawColor(...colors.gold);
    doc.setFillColor(...colors.gold);
    doc.circle(badgeX, badgeY, 45, 'FD');
    
    doc.setDrawColor(...colors.white);
    doc.setLineWidth(2);
    doc.circle(badgeX, badgeY, 40, 'S');
    
    doc.setTextColor(...colors.white);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("XCCM", badgeX, badgeY - 5, { align: 'center' });
    doc.setFontSize(8);
    doc.text(tx.certified, badgeX, badgeY + 10, { align: 'center' });

    // 7. Pied de page (Signatures)
    const lineY = 530;
    doc.setDrawColor(...colors.lightGray);
    doc.setLineWidth(1);
    
    // Signature Auteur
    doc.line(100, lineY, 250, lineY);
    doc.setFontSize(10);
    doc.setTextColor(...colors.darkGray);
    doc.text(tx.trainer, 175, lineY + 15, { align: 'center' });
    doc.setFont("helvetica", "bold");
    doc.text(courseData.author.name, 175, lineY - 5, { align: 'center' });

    // Signature Plateforme
    doc.line(pageWidth - 250, lineY, pageWidth - 100, lineY);
    doc.setFont("helvetica", "normal");
    doc.text(tx.direction, pageWidth - 175, lineY + 15, { align: 'center' });
    doc.setFont("helvetica", "bold");
    doc.text(tx.pedagogy, pageWidth - 175, lineY - 5, { align: 'center' });

    // Date
    const date = new Date().toLocaleDateString(locale === 'en' ? 'en-US' : 'fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(tx.issuedOn(date), pageWidth / 2, 570, { align: 'center' });

    doc.save(`${tx.file}_${courseData.title.replace(/\s+/g, '_')}.pdf`);
    return true;
  } catch (error) {
    console.error("Erreur lors de la génération du certificat:", error);
    return false;
  }
};
