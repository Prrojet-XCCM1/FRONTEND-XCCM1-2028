/**
 * Le cours pour les pages de lecture (lecteur pas à pas, PDF, Word), à partir du document de l'éditeur.
 *
 * Les pages de lecture vont partie → chapitre → paragraphe → notion. La vraie section, entre le chapitre et le
 * paragraphe, est gardée sur chaque paragraphe qu'elle contient (Paragraph.section) : les pages la montrent au-dessus
 * de lui. Les niveaux sont facultatifs dans l'éditeur ; un niveau sauté est remplacé ici par un élément sans titre,
 * que les pages n'affichent pas.
 *
 * Les exercices restent au niveau où ils sont, sauf ceux d'une section, qui vont dans son chapitre, et ceux d'une
 * notion, qui vont dans son paragraphe.
 */

import type { JSONContent } from '@tiptap/core';
import type { Chapter, Paragraph, Section, SectionLue } from '@/types/course';
import { blocsDe, estElement } from './arbreEditeur';

/** Le texte brut d'un contenu de l'éditeur, avec les listes numérotées et les formules. */
export const extractTextFromContent = (content: any): string => {
    if (!content) return '';
    if (typeof content === 'string') return content;
    
    /**
     * @param node The current node to extract text from
     * @param index The index of the node within its parent's content
     * @param parentType The type of the parent node (e.g., 'orderedList')
     * @param listDepth The nesting level of lists (0 = top level, 1 = first list, 2 = nested list...)
     */
    const extract = (node: any, index: number = 0, parentType?: string, listDepth: number = 0): string => {
        if (!node) return '';
        if (typeof node === 'string') return node;
        
        let text = '';
        if (node.type === 'text') {
            text = node.text || '';
        } else if (node.type === 'math') {
            text = ` $${node.attrs?.tex || ''}$ `;
        } else if (node.content && Array.isArray(node.content)) {
            // Increase listDepth ONLY when entering a list node
            const nextListDepth = (node.type === 'orderedList' || node.type === 'bulletList') ? listDepth + 1 : listDepth;
            text = node.content.map((child: any, i: number) => extract(child, i, node.type, nextListDepth)).join('');
        }

        // Add formatting/structure based on node type
        if (node.type === 'paragraph' || node.type === 'heading') {
            return text.trim() ? text.trim() + '\n' : '';
        }
        
        if (node.type === 'listItem') {
            // Indentation: 2 spaces per level of nesting (starting from depth 2)
            const indent = '  '.repeat(Math.max(0, listDepth - 1));
            
            if (parentType === 'orderedList') {
                // Formatting: 1. 2. 3. for top level (depth 1), a) b) c) for nested (depth 2+)
                if (listDepth > 1) {
                    const letter = String.fromCharCode(96 + (index + 1)); // 97 is 'a'
                    return `${indent}${letter}) ${text.trim()}\n`;
                }
                return `${indent}${index + 1}. ${text.trim()}\n`;
            }
            return `${indent}• ${text.trim()}\n`;
        }
        
        if (node.type === 'bulletList' || node.type === 'orderedList') {
            return text + '\n';
        }
        
        return text;
    };

    if (Array.isArray(content)) {
        return content.map((node: any, i: number) => extract(node, i)).join('').trim();
    }
    
    return extract(content).trim();
};

type Exercice = NonNullable<Paragraph['exercises']>[number];

const id = (n: JSONContent): string | undefined => (n.attrs?.id ? String(n.attrs.id) : undefined);
const titre = (n: JSONContent): string => String(n.attrs?.title ?? '').trim();
const introduction = (n: JSONContent): string => String(n.attrs?.introduction ?? '');
const elements = (n: JSONContent): JSONContent[] => (n.content ?? []).filter(estElement);
/** Un élément sans titre qui en regroupe d'autres, pour un niveau sauté. */
const remplissage = (type: string, content: JSONContent[]): JSONContent => ({ type, attrs: {}, content });

const exercice = (n: JSONContent): Exercice => ({
    id: id(n),
    title: titre(n) || 'Exercice',
    content: blocsDe(n),
    questions: n.attrs?.questions,
});

const paragraphe = (n: JSONContent, section?: SectionLue): Paragraph => {
    const p: Paragraph = {
        id: id(n), title: titre(n), introduction: introduction(n), content: blocsDe(n),
        notions: [], exercises: [], subItems: [], section,
    };
    const ajouterExercice = (e: JSONContent) => {
        const x = exercice(e);
        p.exercises!.push(x);
        p.subItems!.push({ type: 'exercise', data: x });
    };
    for (const enfant of elements(n)) {
        if (enfant.type === 'exercice') {
            ajouterExercice(enfant);
        } else if (enfant.type === 'notion') {
            const texte = blocsDe(enfant);
            const plainText = extractTextFromContent(texte);
            p.notions.push(plainText);
            p.subItems!.push({ type: 'notion', data: { id: id(enfant), title: titre(enfant) || 'Notion', content: texte, plainText } });
            elements(enfant).filter(e => e.type === 'exercice').forEach(ajouterExercice);
        }
        // Un niveau plus haut dans un paragraphe n'existe pas dans l'éditeur
    }
    return p;
};

const chapitre = (n: JSONContent): Chapter => {
    const c: Chapter = { id: id(n), title: titre(n), introduction: introduction(n), paragraphs: [], exercises: [], subItems: [] };
    const ajouter = (p: Paragraph) => {
        c.paragraphs.push(p);
        c.subItems!.push({ type: 'paragraph', data: p });
    };
    const remplir = (noeuds: JSONContent[], section?: SectionLue) => {
        // Notions hors paragraphe : regroupées dans un paragraphe sans titre
        let notions: JSONContent[] = [];
        const vider = () => {
            if (notions.length) ajouter(paragraphe(remplissage('paragraphe', notions), section));
            notions = [];
        };
        for (const enfant of noeuds.filter(estElement)) {
            if (enfant.type === 'notion') {
                notions.push(enfant);
                continue;
            }
            vider();
            if (enfant.type === 'paragraphe') {
                ajouter(paragraphe(enfant, section));
            } else if (enfant.type === 'exercice') {
                const x = exercice(enfant);
                c.exercises!.push(x);
                c.subItems!.push({ type: 'exercise', data: x });
            } else if (enfant.type === 'section' && !section) {
                const lue: SectionLue = { id: id(enfant), title: titre(enfant), introduction: introduction(enfant) };
                const avant = c.paragraphs.length;
                remplir(enfant.content ?? [], lue);
                // Une section vide se montre quand même
                if (c.paragraphs.length === avant) ajouter(paragraphe(remplissage('paragraphe', []), lue));
            } else {
                remplir(enfant.content ?? [], section);
            }
        }
        vider();
    };
    remplir(n.content ?? []);
    return c;
};

const partie = (n: JSONContent): Section => {
    const s: Section = { id: id(n), title: titre(n), introduction: introduction(n), chapters: [], paragraphs: [], exercises: [], subItems: [] };
    // Ce qui n'est pas dans un chapitre : regroupé dans un chapitre sans titre
    let reste: JSONContent[] = [];
    const vider = () => {
        if (reste.length) {
            const c = chapitre(remplissage('chapitre', reste));
            s.chapters!.push(c);
            s.subItems!.push({ type: 'chapter', data: c });
        }
        reste = [];
    };
    for (const enfant of elements(n)) {
        if (enfant.type === 'chapitre') {
            vider();
            const c = chapitre(enfant);
            s.chapters!.push(c);
            s.subItems!.push({ type: 'chapter', data: c });
        } else if (enfant.type === 'exercice') {
            const x = exercice(enfant);
            s.exercises!.push(x);
            s.subItems!.push({ type: 'exercise', data: x });
        } else {
            reste.push(enfant);
        }
    }
    vider();
    return s;
};

/** Les parties du cours, à partir du document de l'éditeur (six niveaux facultatifs). */
export const documentVersParties = (document: JSONContent | null | undefined): Section[] => {
    const parties: Section[] = [];
    let reste: JSONContent[] = [];
    const vider = () => {
        if (reste.length) parties.push(partie(remplissage('partie', reste)));
        reste = [];
    };
    for (const n of (document?.content ?? []).filter(estElement)) {
        if (n.type === 'partie') {
            vider();
            parties.push(partie(n));
        } else {
            reste.push(n);
        }
    }
    vider();
    return parties;
};

/** Le nom à montrer pour un paragraphe dans une liste : son titre, sinon celui de sa première notion. */
export const nomDuParagraphe = (p: Paragraph): string => {
    if (p.title) return p.title;
    const notion = p.subItems?.find(i => i.type === 'notion');
    return notion && typeof notion.data !== 'string' && 'title' in notion.data ? String(notion.data.title ?? '') : '';
};
