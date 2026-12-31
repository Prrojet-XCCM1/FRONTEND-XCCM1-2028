'use client';

import type { CourseData, Chapter, Paragraph, Section, SubItem } from '@/types/course';
import { contenuHtml, echapper, exerciceHtml, notionHtml } from './export/html';
import { nomDeFichier } from './DownloadPdf';
import { avecLibelles, libellesCourants, libellesExport } from './export/libelles';

/** Vrai si ce paragraphe est le premier de sa section. */
const debutDeSection = (chapter: Chapter, pIdx: number) => {
    const section = chapter.paragraphs[pIdx].section;
    return !!section && section !== chapter.paragraphs[pIdx - 1]?.section;
};

const SAUT_DE_PAGE = '<br clear="all" style="page-break-before:always; mso-break-type:section-break">';

const introHtml = (intro: string | undefined, couleur: string) =>
    intro && intro.trim()
        ? `<div style="padding: 8px 12px; margin: 8px 0; border-left: 4px solid ${couleur}; background-color: #F9FAFB;">
               <p style="font-style: italic; color: #4B5563; margin: 0;">${echapper(intro.trim())}</p>
           </div>`
        : '';

type ExerciceLu = { title?: string; content?: unknown; questions?: { text: string; options?: string[] }[] };

const exercicesHtml = (liste: ExerciceLu[] | undefined, ancien: ExerciceLu | undefined, ancienContenu: unknown) => {
    if (liste && liste.length) return liste.map(e => exerciceHtml(e.title, e.content, e.questions)).join('');
    if (ancien || ancienContenu) return exerciceHtml(ancien?.title, ancienContenu, ancien?.questions);
    return '';
};

/** Un paragraphe du cours : son texte, puis ses notions et ses exercices dans leur ordre. */
const paragrapheHtml = (para: Paragraph, numero: number, ancre: string) => {
    let html = '';
    if (para.title) html += `<h4 id="${ancre}" style="color: #EA580C; margin: 18px 0 6px;">${numero}. ${echapper(para.title)}</h4>`;
    html += `<div style="margin-left: 20px;">`;
    html += introHtml(para.introduction, '#FB923C');
    html += contenuHtml(para.content);
    if (para.subItems && para.subItems.length > 0) {
        html += para.subItems.map((sub: SubItem) => {
            if (sub.type === 'notion') {
                return typeof sub.data === 'string' ? notionHtml(undefined, sub.data) : notionHtml(sub.data.title, sub.data.content ?? sub.data.plainText);
            }
            if (sub.type === 'exercise') return exerciceHtml(sub.data.title, sub.data.content, sub.data.questions);
            return '';
        }).join('');
    } else {
        html += (para.notions ?? []).map(n => notionHtml(undefined, n)).join('');
        html += exercicesHtml(para.exercises, para.exercise, para.exerciseContent);
    }
    return html + `</div>`;
};

const titrePartie = (section: Section, i: number) => {
    const l = libellesCourants();
    return section.title ? l.etiquette(`${l.partie} ${i + 1}`, echapper(section.title.toUpperCase())) : `${l.partie} ${i + 1}`;
};
const titreChapitre = (chapter: Chapter, i: number) => {
    const l = libellesCourants();
    return chapter.title ? l.etiquette(`${l.chapitre} ${i + 1}`, echapper(chapter.title)) : `${l.chapitre} ${i + 1}`;
};

const sommaireHtml = (courseData: CourseData) => {
    let html = `<div style="margin-bottom: 40px;"><h2 style="text-align: center; color: #5B21B6; border: none;">${libellesCourants().sommaire}</h2>`;
    const ligne = (ancre: string, texte: string, marge: number, couleur: string, taille: number, gras: boolean) =>
        `<p style="margin: 3px 0 3px ${marge}px;"><a href="#${ancre}" style="text-decoration: none; color: ${couleur}; font-size: ${taille}pt;${gras ? ' font-weight: bold;' : ''}">${texte}</a></p>`;
    courseData.sections.forEach((section, si) => {
        html += ligne(`p${si}`, titrePartie(section, si), 0, '#7C3AED', 13, true);
        (section.chapters ?? []).forEach((ch, ci) => {
            html += ligne(`p${si}c${ci}`, titreChapitre(ch, ci), 22, '#059669', 11.5, true);
            ch.paragraphs.forEach((p, pi) => {
                if (debutDeSection(ch, pi) && p.section!.title) {
                    html += `<p style="margin: 3px 0 2px 36px; color: #0284C7; font-weight: bold; font-size: 10.5pt;">${echapper(p.section!.title)}</p>`;
                }
                if (p.title) html += ligne(`p${si}c${ci}g${pi}`, `${pi + 1}. ${echapper(p.title)}`, 44, '#EA580C', 10.5, false);
            });
        });
        (section.paragraphs ?? []).forEach((p, pi) => {
            if (p.title) html += ligne(`p${si}g${pi}`, `${pi + 1}. ${echapper(p.title)}`, 22, '#EA580C', 10.5, false);
        });
    });
    return html + `</div>`;
};

/** Le cours en fichier Word (.doc : du HTML que Word ouvre), avec code, tableaux et formules. */
const coursEnWord = (courseData: CourseData, locale?: string) => avecLibelles(libellesExport(locale), () => {
    const l = libellesCourants();
    let corps = `
        <div style="text-align: center; padding-top: 150px;">
            <h1 style="font-size: 36pt; margin-bottom: 40px; color: #5B21B6;">${echapper(courseData.title.toUpperCase())}</h1>
            <div style="margin-top: 380px;">
                <p style="font-size: 16pt; color: #4B5563;">${l.etiquette(l.categorie, echapper(courseData.category || l.categorieParDefaut))}</p>
                ${courseData.author?.name ? `<p style="font-size: 14pt; color: #4B5563;">${l.etiquette(l.auteur, echapper(courseData.author.name))}</p>` : ''}
                <p style="font-size: 11pt; color: #9CA3AF; margin-top: 40px;">${l.genereLe(new Date().toLocaleDateString(l.formatDate))}</p>
            </div>
        </div>
        ${SAUT_DE_PAGE}
    `;
    if (courseData.sections.length > 0) corps += sommaireHtml(courseData) + SAUT_DE_PAGE;

    const introduction = contenuHtml(courseData.introduction);
    if (introduction) corps += `<h2 style="text-align: center; color: #5B21B6; border: none;">${l.introduction}</h2>${introduction}`;

    courseData.sections.forEach((section, si) => {
        corps += `<h2 id="p${si}">${titrePartie(section, si)}</h2>`;
        corps += introHtml(section.introduction, '#7C3AED');
        (section.chapters ?? []).forEach((ch, ci) => {
            corps += `<h3 id="p${si}c${ci}">${titreChapitre(ch, ci)}</h3>`;
            corps += introHtml(ch.introduction, '#059669');
            ch.paragraphs.forEach((p, pi) => {
                if (debutDeSection(ch, pi)) {
                    if (p.section!.title) corps += `<h4 style="color: #0284C7; margin: 16px 0 6px;">${echapper(p.section!.title)}</h4>`;
                    corps += introHtml(p.section!.introduction, '#0284C7');
                }
                corps += paragrapheHtml(p, pi + 1, `p${si}c${ci}g${pi}`);
            });
            corps += exercicesHtml(ch.exercises, ch.exercise, ch.exerciseContent);
        });
        (section.paragraphs ?? []).forEach((p, pi) => { corps += paragrapheHtml(p, pi + 1, `p${si}g${pi}`); });
        corps += exercicesHtml(section.exercises, section.exercise, section.exerciseContent);
    });

    const conclusion = contenuHtml(courseData.conclusion);
    if (conclusion) {
        corps += `<div style="margin-top: 40px; border-top: 2px solid #5B21B6; padding-top: 16px;"><h2 style="border: none;">${l.conclusion}</h2>${conclusion}</div>`;
    }

    return `
        <html xmlns:o='urn:schemas-microsoft-com:office:office'
              xmlns:w='urn:schemas-microsoft-com:office:word'
              xmlns='http://www.w3.org/TR/REC-html40'>
        <head>
            <meta charset='utf-8'>
            <title>${echapper(courseData.title)}</title>
            <style>
                body { font-family: 'Calibri', 'Arial', sans-serif; font-size: 11pt; color: #1F2937; }
                h2 { color: #7C3AED; border-bottom: 2px solid #DDD; padding-bottom: 6px; margin-top: 40px; }
                h3 { color: #059669; margin-top: 28px; }
                p { line-height: 1.5; margin: 0 0 8px; }
                li { margin-bottom: 3px; }
            </style>
        </head>
        <body>${corps}</body>
        </html>
    `;
});

/** Télécharge le cours au format Word. */
export const downloadCourseAsDocx = async (courseData: CourseData, locale?: string) => {
    try {
        const blob = new Blob(['\ufeff', coursEnWord(courseData, locale)], { type: 'application/msword' });
        const url = URL.createObjectURL(blob);
        const lien = document.createElement('a');
        lien.href = url;
        lien.download = nomDeFichier(courseData.title, 'doc');
        document.body.appendChild(lien);
        lien.click();
        lien.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
        console.error('Erreur lors du téléchargement Word:', error);
    }
};

export { coursEnWord };
