/**
 * Le contenu de l'éditeur (TipTap) en HTML, pour le fichier Word : code, tableaux, formules, listes, images.
 * Le style est écrit sur chaque balise : Word lit mal les feuilles de style.
 */
import type { JSONContent } from '@tiptap/core';
import { sansTitreRepete, texEnMorceaux } from './contenu';
import { nombreDeColonnes, tableauDuNoeud, texteDuBloc, type Tableau } from './tableau';
import { libellesCourants } from './libelles';

export const echapper = (texte: string) =>
    texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const MONO = "font-family: Consolas, 'Courier New', monospace;";

const formule = (tex: string) =>
    texEnMorceaux(tex).map(m => (m.pos ? `<${m.pos}>${echapper(m.t)}</${m.pos}>` : echapper(m.t))).join('');

const enLigne = (nodes: JSONContent[] | undefined): string =>
    (nodes ?? []).map(n => {
        if (n.type === 'hardBreak') return '<br/>';
        if (n.type === 'math') return `<i>${formule(String(n.attrs?.tex ?? ''))}</i>`;
        if (n.type !== 'text') return enLigne(n.content);
        let t = echapper(n.text ?? '');
        for (const m of n.marks ?? []) {
            if (m.type === 'bold') t = `<b>${t}</b>`;
            else if (m.type === 'italic') t = `<i>${t}</i>`;
            else if (m.type === 'strike') t = `<s>${t}</s>`;
            else if (m.type === 'underline') t = `<u>${t}</u>`;
            else if (m.type === 'code') t = `<span style="${MONO} font-size: 10pt; background: #F3F4F6; color: #BE185D;">${t}</span>`;
            else if (m.type === 'link' && m.attrs?.href) t = `<a href="${echapper(String(m.attrs.href))}">${t}</a>`;
            else if (m.type === 'highlight') t = `<span style="background: ${m.attrs?.color || '#FEF08A'};">${t}</span>`;
        }
        return t;
    }).join('');

const tableauHtml = (t: Tableau) => {
    const colonnes = nombreDeColonnes(t);
    const cellule = (c: string | undefined, entete: boolean) =>
        `<${entete ? 'th' : 'td'} style="border: 1px solid #9CA3AF; padding: 4px 6px; text-align: left; vertical-align: top;${entete ? ' background: #F3F4F6;' : ''}">${echapper(c ?? '').replace(/\n/g, '<br/>')}</${entete ? 'th' : 'td'}>`;
    const rangee = (r: string[], entete: boolean) =>
        `<tr>${Array.from({ length: colonnes }, (_, i) => cellule(r[i], entete)).join('')}</tr>`;
    return `<table style="border-collapse: collapse; width: 100%; margin: 6px 0 10px; font-size: 10pt;">`
        + (t.entetes ? `<thead>${rangee(t.entetes, true)}</thead>` : '')
        + `<tbody>${t.lignes.map(r => rangee(r, false)).join('')}</tbody></table>`;
};

const blocHtml = (n: JSONContent): string => {
    switch (n.type) {
        case 'paragraph': {
            const enfants = n.content ?? [];
            if (enfants.length === 0) return '';
            if (enfants.length === 1 && enfants[0].type === 'math') {
                return `<p style="text-align: center;"><i>${formule(String(enfants[0].attrs?.tex ?? ''))}</i></p>`;
            }
            const align = n.attrs?.textAlign && n.attrs.textAlign !== 'left' ? ` style="text-align: ${n.attrs.textAlign};"` : '';
            return `<p${align}>${enLigne(enfants)}</p>`;
        }
        case 'heading': {
            // h1 à h4 sont pris par la partie, le chapitre, la section et le paragraphe
            const niveau = Math.min(6, Number(n.attrs?.level ?? 2) + 3);
            const taille = niveau <= 5 ? 12 : 11;
            return `<h${niveau} style="color: #5B21B6; font-size: ${taille}pt; margin: 10px 0 4px;">${enLigne(n.content)}</h${niveau}>`;
        }
        case 'bulletList':
            return `<ul>${(n.content ?? []).map(li => `<li>${contenuHtml(li.content)}</li>`).join('')}</ul>`;
        case 'orderedList':
            return `<ol start="${Number(n.attrs?.start ?? 1)}">${(n.content ?? []).map(li => `<li>${contenuHtml(li.content)}</li>`).join('')}</ol>`;
        case 'codeBlock': {
            const tableau = tableauDuNoeud(n);
            if (tableau) return tableauHtml(tableau);
            return `<pre style="${MONO} font-size: 9.5pt; background: #F3F4F6; border: 1px solid #E5E7EB; padding: 8px; white-space: pre-wrap;">${echapper(texteDuBloc(n))}</pre>`;
        }
        case 'blockquote': {
            const avecImage = (n.content ?? []).some(c => c.type === 'image');
            return avecImage
                ? `<div style="text-align: center;">${contenuHtml(n.content)}</div>`
                : `<blockquote style="border-left: 3px solid #C4B5FD; padding-left: 10px; font-style: italic; color: #4B5563;">${contenuHtml(n.content)}</blockquote>`;
        }
        case 'image': {
            const src = String(n.attrs?.src ?? '');
            if (!src) return '';
            const largeur = parseFloat(String(n.attrs?.width ?? ''));
            return `<p style="text-align: center;"><img src="${echapper(src)}"${largeur > 0 && !String(n.attrs?.width).endsWith('%') ? ` width="${Math.min(largeur, 600)}"` : ' style="max-width: 100%;"'}/></p>`;
        }
        case 'horizontalRule':
            return '<hr/>';
        case 'notion':
            return notionHtml(n.attrs?.title, n.content);
        case 'exercice':
            return exerciceHtml(n.attrs?.title, n.content);
        case 'text':
            return `<p>${enLigne([n])}</p>`;
        default:
            return n.content ? contenuHtml(n.content) : '';
    }
};

/** Un contenu de l'éditeur, ou du texte simple pour les anciens cours. */
export const contenuHtml = (contenu: unknown): string => {
    if (!contenu) return '';
    if (typeof contenu === 'string') {
        const t = contenu.trim();
        if (t.startsWith('[') || t.startsWith('{')) {
            try { return contenuHtml(JSON.parse(t)); } catch { /* du texte */ }
        }
        return t.split(/\n+/).filter(Boolean).map(l => `<p>${echapper(l)}</p>`).join('');
    }
    const nodes = (Array.isArray(contenu) ? contenu : [contenu]) as JSONContent[];
    return nodes.filter(Boolean).map(blocHtml).join('');
};

export const notionHtml = (titre: string | undefined, contenu: unknown) =>
    `<div style="border-left: 3px solid #FECACA; padding-left: 12px; margin: 12px 0;">`
    + (titre ? `<p style="color: #DC2626; font-weight: bold; margin-bottom: 4px;">${echapper(titre)}</p>` : '')
    + contenuHtml(sansTitreRepete(contenu, titre))
    + `</div>`;

interface Question { text: string; options?: string[] }

export const exerciceHtml = (titre: string | undefined, contenu: unknown, questions?: Question[]) =>
    `<div style="margin: 16px 0; padding: 12px 14px; border: 1px solid #C7D2FE; background: #EEF2FF;">`
    + `<p style="color: #4F46E5; font-weight: bold; margin-top: 0;">${echapper(libellesCourants().etiquette(libellesCourants().exercice, titre || libellesCourants().exerciceSansTitre))}</p>`
    + contenuHtml(sansTitreRepete(contenu, titre))
    + (questions ?? []).map((q, i) => `<p style="margin-bottom: 2px;"><b>${i + 1}. ${echapper(q.text)}</b></p>`
        + (q.options ?? []).map((o, j) => `<p style="margin: 0 0 0 20px;">${String.fromCharCode(97 + j)}) ${echapper(o)}</p>`).join('')).join('')
    + `</div>`;
