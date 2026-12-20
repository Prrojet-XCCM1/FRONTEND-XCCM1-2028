import React, { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import {
    Trash2, Copy, ClipboardPaste,
    GripVertical, Edit2, X,
    ArrowUpRight, Unlink, Lock, Building2, Globe, History, BadgeCheck
} from 'lucide-react';
import type { Visibilite } from '@/lib/services/BibliothequeService';
import type { InfosPartage } from './TableOfContents';
import { TableOfContentsItem, ItemType, getAllowedChildTypes, getItemIcon } from './TableOfContentsUtils';
import { ITEM_COLORS } from '@/types/editor.types';

const COULEURS_TOC: Record<ItemType, string> = ITEM_COLORS;

const VISIBILITES: { valeur: Visibilite; Icone: React.ElementType }[] = [
    { valeur: 'PRIVE', Icone: Lock },
    { valeur: 'ETABLISSEMENT', Icone: Building2 },
    { valeur: 'PUBLIC', Icone: Globe },
];

const BORDURES: Partial<Record<ItemType, string>> = {
    course: 'border-blue-500',
    part: 'border-purple-500',
    chapter: 'border-green-500',
    section: 'border-sky-500',
    paragraph: 'border-yellow-500',
    notion: 'border-red-500',
    exercise: 'border-indigo-500',
};

/** Clé de traduction du bouton qui ajoute un élément de ce type. */
const AJOUTS: Partial<Record<ItemType, string>> = {
    part: 'addPart',
    chapter: 'addChapter',
    section: 'addSection',
    paragraph: 'addParagraph',
    notion: 'addNotion',
    exercise: 'addExercise',
};

interface ContextMenuPosition {
    x: number;
    y: number;
}

interface ActionMenuProps {
    visible: boolean;
    position: ContextMenuPosition;
    item: TableOfContentsItem;
    onClose: () => void;
    onAddItem: (type: ItemType, parentId?: string) => void;
    onCopyItem: (itemId: string) => void;
    onPasteItem: (targetId: string) => void;
    onDuplicateItem: (itemId: string) => void;
    onDeleteItem: (itemId: string) => void;
    onViewItem: (itemId: string) => void;
    onDragStart: (itemId: string) => void;
    onRenameItem: (itemId: string) => void;
    canPaste: boolean;
    /** Élément enregistré élément par élément : son partage. Null sinon. */
    partage?: InfosPartage | null;
    peutChangerVisibilite?: boolean;
    onDetach?: (itemId: string) => void;
    onVisibility?: (itemId: string, visibilite: Visibilite) => void;
    /** Ses états enregistrés : seulement pour un élément enregistré élément par élément. */
    onHistory?: (itemId: string) => void;
    /** Marque relu un élément produit par l'IA (avecEnfants : aussi ce qu'il contient). */
    onValidate?: (itemId: string, avecEnfants: boolean) => void;
}

const ActionMenu: React.FC<ActionMenuProps> = ({
    visible,
    position,
    item,
    onClose,
    onAddItem,
    onCopyItem,
    onPasteItem,
    onDuplicateItem,
    onDeleteItem,
    onViewItem,
    onDragStart,
    onRenameItem,
    canPaste,
    partage,
    peutChangerVisibilite = false,
    onDetach,
    onVisibility,
    onHistory,
    onValidate,
}) => {
    const t = useTranslations('editor.actionMenu');
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!visible || !menuRef.current) return;

        // Calcul optimisé de la position pour s'assurer que le menu est entièrement visible
        const menuRect = menuRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const viewportWidth = window.innerWidth;

        let adjustedX = position.x;
        let adjustedY = position.y;

        // Ajustement horizontal
        if (position.x + menuRect.width > viewportWidth) {
            adjustedX = Math.max(5, position.x - menuRect.width);
        }

        // Ajustement vertical
        if (position.y + menuRect.height > viewportHeight) {
            adjustedY = Math.max(5, viewportHeight - menuRect.height - 10); // 10px de marge
        }

        // Application des ajustements
        if (menuRef.current) {
            menuRef.current.style.left = `${adjustedX}px`;
            menuRef.current.style.top = `${adjustedY}px`;
        }
    }, [visible, position]);

    const getItemTypeIcon = (type: ItemType) => {
        const Icone = getItemIcon(type);
        return <Icone size={14} style={{ color: COULEURS_TOC[type] }} />;
    };

    const getItemColor = (type: ItemType): string => BORDURES[type] ?? 'border-gray-500';

    const allowedChildTypes = getAllowedChildTypes(item.type);

    const renderAddButtons = () => {
        if (allowedChildTypes.length === 0) return null;

        return (
            <div className="border-t border-gray-100 pt-1.5 mt-1 px-1">
                <div className="text-xs font-medium text-purple-600 mb-1 px-1">{t('add')}</div>
                <div className="flex flex-wrap gap-1 px-1">
                    {allowedChildTypes.map(type => {
                        const Icone = getItemIcon(type);
                        return (
                            <button
                                key={type}
                                className="p-1 text-xs rounded-md bg-gray-50 hover:bg-gray-100 transition-colors flex items-center justify-center"
                                style={{ color: COULEURS_TOC[type] }}
                                onClick={() => onAddItem(type, item.id)}
                                title={t(AJOUTS[type] ?? 'add')}
                            >
                                <Icone size={12} />
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div
            ref={menuRef}
            className="context-menu absolute bg-white rounded-lg shadow-lg border border-purple-200 py-1 z-50 w-40 overflow-hidden backdrop-blur-sm bg-opacity-98"
            style={{
                top: position.y,
                left: position.x,
                boxShadow: '0 4px 14px rgba(124, 58, 237, 0.15)'
            }}
        >
            <div className={`px-2 py-1 mb-0.5 border-l-2 ${getItemColor(item.type)} bg-gradient-to-r from-purple-50 to-white`}>
                <div className="flex items-center justify-between">
                    <div className="text-xs font-medium text-gray-800 truncate flex items-center gap-1">
                        {getItemTypeIcon(item.type)}
                        <span className="truncate max-w-24">{item.title}</span>
                    </div>
                    <button
                        className="text-gray-400 hover:text-purple-600 p-0.5 rounded-full hover:bg-purple-50 transition-colors"
                        onClick={onClose}
                    >
                        <X size={12} />
                    </button>
                </div>
                <div className="text-xs text-gray-500 mt-0.5 pl-5">
                    {t(`types.${item.type}`)} {item.number}
                </div>
            </div>

            <div className="p-0.5 pt-1">
                <button
                    className="flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-purple-50 text-gray-700 transition-colors"
                    onClick={() => onViewItem(item.id)}
                >
                    <ArrowUpRight size={12} className="text-indigo-500" />
                    <span>{t('open')}</span>
                </button>

                <button
                    className="flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-purple-50 text-gray-700 transition-colors"
                    onClick={() => onRenameItem(item.id)}
                >
                    <Edit2 size={12} className="text-violet-500" />
                    <span>{t('rename')}</span>
                </button>

                {partage?.toValidate && onValidate && (
                    <>
                        <button
                            data-action="valider"
                            className="flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-amber-50 text-gray-700 transition-colors"
                            onClick={() => onValidate(item.id, false)}
                        >
                            <BadgeCheck size={12} className="text-amber-600" />
                            <span>{t('validate')}</span>
                        </button>
                        {item.children && item.children.length > 0 && (
                            <button
                                data-action="valider-tout"
                                className="flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-amber-50 text-gray-700 transition-colors"
                                onClick={() => onValidate(item.id, true)}
                            >
                                <BadgeCheck size={12} className="text-amber-600" />
                                <span>{t('validateWithChildren')}</span>
                            </button>
                        )}
                    </>
                )}

                {partage && onHistory && (
                    <button
                        data-action="historique"
                        className="flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-purple-50 text-gray-700 transition-colors"
                        onClick={() => onHistory(item.id)}
                    >
                        <History size={12} className="text-teal-600" />
                        <span>{t('history')}</span>
                    </button>
                )}

                <button
                    className="flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-purple-50 text-gray-700 transition-colors"
                    onClick={() => onCopyItem(item.id)}
                >
                    <Copy size={12} className="text-blue-500" />
                    <span>{t('copy')}</span>
                </button>

                <button
                    className={`flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-purple-50 transition-colors ${canPaste ? 'text-gray-700' : 'text-gray-400 cursor-not-allowed'}`}
                    onClick={() => canPaste && onPasteItem(item.id)}
                    disabled={!canPaste}
                >
                    <ClipboardPaste size={12} className={canPaste ? 'text-green-500' : 'text-gray-400'} />
                    <span>{t('paste')}</span>
                </button>

                <button
                    className="flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-purple-50 text-gray-700 transition-colors"
                    onClick={() => onDuplicateItem(item.id)}
                >
                    <Copy size={12} className="text-purple-500" />
                    <span>{t('duplicate')}</span>
                </button>

                <button
                    className="flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-purple-50 text-gray-700 transition-colors"
                    onClick={() => onDragStart(item.id)}
                >
                    <GripVertical size={12} className="text-gray-500" />
                    <span>{t('move')}</span>
                </button>
            </div>

            {partage && ((partage.courseCount > 1 && onDetach) || (peutChangerVisibilite && partage.visibility && onVisibility)) && (
                <div className="border-t border-gray-100 mx-1 my-0.5 pt-0.5">
                    {partage.courseCount > 1 && onDetach && (
                        <button
                            data-action="detacher"
                            className="flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-amber-50 text-gray-700 transition-colors"
                            onClick={() => onDetach(item.id)}
                            title={t('detachHint')}
                        >
                            <Unlink size={12} className="text-amber-600" />
                            <span>{t('detach', { count: partage.courseCount })}</span>
                        </button>
                    )}
                    {peutChangerVisibilite && partage.visibility && onVisibility && (
                        <div className="px-2 py-1">
                            <div className="text-[10px] font-medium text-gray-500 mb-0.5">{t('visibility')}</div>
                            <div className="flex gap-1">
                                {VISIBILITES.map(({ valeur, Icone }) => (
                                    <button
                                        key={valeur}
                                        data-visibilite={valeur}
                                        title={t(`visibilities.${valeur}`)}
                                        onClick={() => onVisibility(item.id, valeur)}
                                        className={`flex-1 flex items-center justify-center rounded-md py-1 transition-colors ${partage.visibility === valeur ? 'bg-purple-600 text-white' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'}`}
                                    >
                                        <Icone size={12} />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="border-t border-gray-100 mx-1 my-0.5"></div>

            <div className="p-0.5">
                <button
                    className="flex items-center w-full gap-1.5 px-2 py-0.5 text-xs rounded-md hover:bg-red-50 text-red-600 transition-colors"
                    onClick={() => onDeleteItem(item.id)}
                >
                    <Trash2 size={12} className="text-red-500" />
                    <span>{t('delete')}</span>
                </button>
            </div>

            {renderAddButtons()}
        </div>
    );
};

export default ActionMenu;
