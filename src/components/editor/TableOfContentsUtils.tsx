import {
    BookOpen,
    Layers,
    FileText,
    Lightbulb,
    HelpCircle,
    Rows3,
    LucideIcon
} from 'lucide-react';

import { TableOfContentsItem, ItemType } from '@/types/editor.types';

export type { TableOfContentsItem, ItemType };

export interface ContextMenuPosition {
    x: number;
    y: number;
}

// Fonctions utilitaires pour les éléments de la table des matières
export const getItemIcon = (type: ItemType): LucideIcon => {
    switch (type) {
        case 'course': return BookOpen;
        case 'part': return Layers;
        case 'chapter': return BookOpen;
        case 'section': return Rows3;
        case 'paragraph': return FileText;
        case 'notion': return Lightbulb;
        case 'exercise': return HelpCircle;
        default: return FileText;
    }
};

export const getItemColor = (type: ItemType) => {
    switch (type) {
        case 'course': return 'bg-blue-50 text-blue-800 border-blue-200';
        case 'part': return 'bg-purple-50 text-purple-800 border-purple-200';
        case 'chapter': return 'bg-green-50 text-green-800 border-green-200';
        case 'section': return 'bg-sky-50 text-sky-800 border-sky-200';
        case 'paragraph': return 'bg-yellow-50 text-yellow-800 border-yellow-200';
        case 'notion': return 'bg-red-50 text-red-800 border-red-200';
        case 'exercise': return 'bg-indigo-50 text-indigo-800 border-indigo-200';
        default: return 'bg-gray-50 text-gray-800 border-gray-200';
    }
};

export const getTypeLabel = (type: ItemType) => {
    switch (type) {
        case 'course': return 'Cours';
        case 'part': return 'Partie';
        case 'chapter': return 'Chapitre';
        case 'section': return 'Section';
        case 'paragraph': return 'Paragraphe';
        case 'notion': return 'Notion';
        case 'exercise': return 'Exercice';
        default: return '';
    }
};

export const getIndentation = (level: number) => {
    // Tailwind needs explicit complete class names to avoid being purged.
    // We increase the step size significantly to make the hierarchy visible.
    const indentMap = [
        'ml-0',    // Level 0 (Course)
        'ml-3',    // Level 1 (Partie)
        'ml-6',    // Level 2 (Chapitre)
        'ml-8',    // Level 3 (Section)
        'ml-10',   // Level 4 (Paragraphe)
        'ml-14',   // Level 5 (Notion)
        'ml-16'    // Level 6+ (Exercice)
    ];
    return indentMap[Math.min(level, indentMap.length - 1)];
};

// Fonctions pour la gestion de la hiérarchie et des numéros
export const recomputeAllNumbers = (items: TableOfContentsItem[]): TableOfContentsItem[] => {
    const rootLevelItems = items.filter(item => item.level === 0 || item.level === 1); // Helper to catch top levels if multiple

    // Correction: Sometimes course is level 0, sections level 1.
    // We recompute starting from the provided list.

    // Create a deep copy to avoid mutating state directly if needed, though usually we replace state.
    const newItems = JSON.parse(JSON.stringify(items));

    const counters: number[] = [];

    // Recursive function is better for flat list if we had one, but here we have a tree.
    // Wait, the input is a tree or a flat list?
    // The interface has `children`, so it's a tree.

    const processNodes = (nodes: TableOfContentsItem[], parentNumber: string = '') => {
        nodes.forEach((node, index) => {
            const currentNum = parentNumber ? `${parentNumber}.${index + 1}` : `${index + 1}`;
            node.number = currentNum;
            if (node.children?.length > 0) {
                processNodes(node.children, currentNum);
            }
        });
    };

    processNodes(newItems);
    return newItems;
};

/** Les niveaux, du plus haut au plus bas. Ils sont facultatifs : un élément contient tout niveau plus bas. */
const NIVEAUX_TOC: ItemType[] = ['part', 'chapter', 'section', 'paragraph', 'notion'];

// Fonction pour déterminer quels types d'éléments peuvent être ajoutés à un élément parent
export const getAllowedChildTypes = (type: ItemType): ItemType[] => {
    if (type === 'course') return NIVEAUX_TOC;
    const rang = NIVEAUX_TOC.indexOf(type);
    return rang < 0 ? [] : [...NIVEAUX_TOC.slice(rang + 1), 'exercise'];
};
