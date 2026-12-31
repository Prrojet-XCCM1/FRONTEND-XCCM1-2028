'use client';
import toast from 'react-hot-toast';
import './tiptap-editor.css';

import React, { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useEditor, EditorContent, useEditorState } from '@tiptap/react';
import Color from '@tiptap/extension-color';
import TextStyle from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
// import Image from '@tiptap/extension-image'; // Replaced by ResizableImage
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Dropcursor from '@tiptap/extension-dropcursor';
import Gapcursor from '@tiptap/extension-gapcursor';
import FontFamily from '@tiptap/extension-font-family';
import { Fragment, Slice, Node as PMNode, Schema } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import { QuickExerciseModal, QuestionData } from './QuickExerciseModal';
import { QuestionType } from '@/types/exercise';
// Custom XCCM Hierarchy Nodes
import Heading from '../../extensions/Heading';
import ResizableImage from '../../extensions/ResizableImage';
import { CONTENU_DOCUMENT, Chapitre, COULEURS, ELEMENTS, LIBELLES, Paragraphe, Partie, Section, TypeElement, elementNeuf } from '../../extensions/niveaux';
import { IdsUniques } from '../../extensions/idsUniques';
import Notion from '../../extensions/Notion';
import Exercice from '../../extensions/Exercice';
import MathNode from '../../extensions/Math';
import { DepotBibliotheque, XCCM_BIBLIOTHEQUE_MIME, XCCM_KNOWLEDGE_MIME } from '@/types/editor.types';
import { placeDepot } from '@/utils/arbreEditeur';
import {
  FaAlignLeft,
  FaAlignCenter,
  FaAlignRight,
  FaAlignJustify,
  FaListUl,
  FaListOl,
  FaQuoteLeft,
  FaUnderline,
  FaStrikethrough,
  FaUndo,
  FaRedo,
  FaCode,
  FaMinus,
  FaRemoveFormat,
  FaImage,
  FaLink,
  FaUnlink,
  FaIndent,
  FaOutdent,
  FaFont,
  FaHighlighter,
  FaSearchPlus,
  FaSearchMinus,
  FaExpand
} from 'react-icons/fa';
import { Sigma } from 'lucide-react';

interface MainEditorProps {
  initialContent?: string;
  onContentChange?: (content: string) => void;
  onEditorReady?: (editor: any) => void; // Callback when editor is ready
  children?: React.ReactNode;
  /**
   * Un élément de la bibliothèque déposé dans le cours (BibliothequePanel) : le serveur l'ajoute, à la fin de parentId
   * (null : la racine) ou devant beforeId.
   */
  onDepotBibliotheque?: (depot: DepotBibliotheque, parentId: string | null, beforeId: string | null) => void;
}

// Define the Indent extension since it's not in starter-kit by default in the way we might want, 
// or simpler, just use a keyboard shortcut or command wrapper if Tiptap has native support.
// Actually Tiptap has no native "Indent" extension in the core free set that works on paragraphs universally without list.
// But we can implement a simple one or check if we want it for lists only.
// For now, let's assume we want it for lists and potentially paragraphs (via margin/padding).
// A simple way is to use a custom extension for indentation.

// Let's stick to what's available or simple. StarterKit includes ListItem which supports indentation in lists.
// For paragraphs, we might need a custom extension. 
// For now, I'll add the UI and wire it to valid commands.

const fontOptions = [
  { value: 'Inter', label: 'Inter' },
  { value: 'Arial', label: 'Arial' },
  { value: 'Helvetica', label: 'Helvetica' },
  { value: 'Times New Roman', label: 'Times New Roman' },
  { value: 'Garamond', label: 'Garamond' },
  { value: 'Courier New', label: 'Courier New' },
  { value: 'Georgia', label: 'Georgia' },
  { value: 'Verdana', label: 'Verdana' },
  { value: 'Trebuchet MS', label: 'Trebuchet MS' },
  { value: 'Comic Sans MS', label: 'Comic Sans MS' },
];

const nodeTypeFrench: Record<string, string> = {
  heading: 'Titre de cours',
  ...LIBELLES,
};

export interface MainEditorRef {
  handleTOCAction: (action: 'rename' | 'delete' | 'move' | 'duplicate' | 'paste' | 'copy' | 'add', itemId: string, payload?: string | { targetId: string, position: 'before' | 'after' | 'inside' } | any) => void;
}

let globalIdCounter = 0;

/**
 * Recursively clones a node and all its children, assigning new unique IDs.
 * Use this when pasting or dropping content to avoid React key collisions.
 */
const regenerateIds = (node: PMNode): PMNode => {
  if (node.isText) {
    return node;
  }

  const children: PMNode[] = [];
  node.content.forEach(child => {
    children.push(regenerateIds(child));
  });

  const attrs = { ...node.attrs };
  if (attrs.id !== undefined) {
    const timestamp = Date.now();
    const sessionIdx = ++globalIdCounter;
    const entropy = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().split('-')[0]
      : Math.random().toString(36).substring(2, 11);
    attrs.id = `${node.type.name}-${timestamp}-${sessionIdx}-${entropy}`;
  }

  return node.type.create(attrs, Fragment.fromArray(children), node.marks);
};

const typeMap: Record<string, string> = {
  course: 'heading',
  part: 'partie',
  chapter: 'chapitre',
  section: 'section',
  paragraph: 'paragraphe',
  notion: 'notion',
  exercise: 'exercice'
};

/**
 * Converts a TOC item (JSON) into a TipTap node JSON.
 * This is used for both Drag & Drop and TOC Paste.
 */
const transformTOCItemToNodeJson = (item: any): any => {
  const nodeType = typeMap[item.type] || 'paragraph';

  // Extract attributes safely
  const attrs: any = {
    id: item.id || `tmp-${Math.random().toString(36).substr(2, 5)}`,
    title: item.title || item.data?.title || item.name || 'Sans titre',
  };

  // Restore introduction if present
  if (item.data?.introduction || item.introduction) {
    attrs.introduction = item.data?.introduction || item.introduction;
  }

  let content: any[] = [];

  // Notion-specific content handling
  if (item.type === 'notion') {
    // If we have plain text data, wrap it in a paragraph
    if (typeof item.data === 'string' && item.data.trim()) {
      content.push({ 
        type: 'paragraph', 
        content: [{ type: 'text', text: item.data }] 
      });
    } else if (typeof item.content === 'string' && item.content.trim()) {
      // Also check item.content as a fallback (used in buildDragPayload)
      // Check if it looks like HTML
      if (item.content.includes('<') && item.content.includes('>')) {
        const tempDiv = typeof document !== 'undefined' ? document.createElement('div') : null;
        if (tempDiv) {
          tempDiv.innerHTML = item.content;
          const parsed: any[] = [];
          tempDiv.childNodes.forEach((node) => {
            if (node.nodeType === 3 && node.textContent?.trim()) {
              parsed.push({ type: 'paragraph', content: [{ type: 'text', text: node.textContent }] });
            } else if (node.nodeName === 'P') {
              const pContent: any[] = [];
              node.childNodes.forEach((child) => {
                if (child.nodeType === 3 && child.textContent) {
                  pContent.push({ type: 'text', text: child.textContent });
                }
              });
              if (pContent.length > 0) {
                parsed.push({ type: 'paragraph', content: pContent });
              }
            }
          });
          if (parsed.length > 0) content = [...content, ...parsed];
        }
      } else {
        // Plain text: wrap in paragraph
        content.push({ 
          type: 'paragraph', 
          content: [{ type: 'text', text: item.content }] 
        });
      }
    }
  }

  // Exercise-specific content handling
  if (item.type === 'exercise' && item.data?.questions) {
    const questionsText = (item.data.questions || [])
      .map((q: any, i: number) => `${i + 1}. ${q.text || q.question}`)
      .join('\n\n');
    content = [{ type: 'paragraph', content: [{ type: 'text', text: questionsText }] }];
  }

  // Recursively handle children
  const childNodes: any[] = [];
  if (item.children && Array.isArray(item.children)) {
    item.children.forEach((child: any) => {
      const result = transformTOCItemToNodeJson(child);
      if (Array.isArray(result)) {
        childNodes.push(...result);
      } else {
        childNodes.push(result);
      }
    });
  }

  return {
    type: nodeType,
    attrs,
    content: [...content, ...childNodes]
  };
};

import Document from '@tiptap/extension-document';

const CustomDocument = Document.extend({
  content: CONTENU_DOCUMENT,
});

export const MainEditor = React.forwardRef<MainEditorRef, MainEditorProps>(({
  initialContent,
  onContentChange,
  onEditorReady,
  children,
  onDepotBibliotheque,
}, ref) => {
  const t = useTranslations('editor.mainToolbar');
  const tNiv = useTranslations('editor.niveaux');
  const headingOptions = [
    { value: 'paragraph', label: t('normalText'), color: '#000000' },
    // Les six niveaux du cours, du plus haut au plus bas
    ...ELEMENTS.map(type => ({ value: type, label: tNiv(type), color: COULEURS[type] })),
  ];
  const [zoom, setZoom] = useState(100);
  // L'éditeur est créé une fois : le dépôt lit toujours la dernière fonction reçue
  const depotRef = useRef(onDepotBibliotheque);
  React.useEffect(() => {
    depotRef.current = onDepotBibliotheque;
  }, [onDepotBibliotheque]);
  const [showQuickExerciseModal, setShowQuickExerciseModal] = useState(false);
  // Stores the ID of the node that triggered exercise creation (Section/Chapitre buttons)
  // null means: use cursor position (toolbar button)
  const [targetNodeId, setTargetNodeId] = useState<string | null>(null);

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 10, 200));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 10, 50));
  const handleZoomReset = () => setZoom(100);

  const TextAlignWithShortcuts = TextAlign.extend({
    addKeyboardShortcuts() {
      return {
        'Mod-Shift-l': () => this.editor.commands.setTextAlign('left'),
        'Mod-Shift-e': () => this.editor.commands.setTextAlign('center'),
        'Mod-Shift-r': () => this.editor.commands.setTextAlign('right'),
        'Mod-Shift-j': () => this.editor.commands.setTextAlign('justify'),
      }
    },
  })

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      CustomDocument,
      StarterKit.configure({
        document: false,
        heading: false, // Disable default heading to use our custom one
        dropcursor: false,
        gapcursor: false,
      }),
      Heading.configure({
        levels: [1, 2, 3, 4, 5, 6],
      }),
      Dropcursor.configure({
        color: '#a78bfa', // Purple to match your theme
        width: 3,
      }),
      Gapcursor,
      FontFamily.configure({
        types: ['textStyle'],
      }),
      TextAlignWithShortcuts.configure({
        // 'image' inclus pour pouvoir aligner les images (gauche/centre/droite)
        // via les boutons d'alignement existants (setTextAlign applique alors
        // l'attribut textAlign au nœud image, lu par ResizableImageComponent).
        types: ['heading', 'paragraph', 'image'],
        alignments: ['left', 'center', 'right', 'justify'],
        defaultAlignment: 'left',
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({
        multicolor: true,
      }),
      ResizableImage,
      Link.configure({
        openOnClick: false,
      }),
      Partie,
      Chapitre,
      Section,
      Paragraphe,
      Notion,
      Exercice,
      MathNode,
      IdsUniques,
    ],
    content: initialContent,
    onUpdate: ({ editor, transaction }) => {
      // Don't trigger autosave or broadcast if the transaction came from a remote collaborator
      if (transaction.getMeta('isRemote')) return;

      onContentChange?.(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'prose dark:prose-invert max-w-none focus:outline-none editor-focusable',
      },
      handleDrop: (view, event, slice, moved) => {
        const bibliotheque = event.dataTransfer?.getData(XCCM_BIBLIOTHEQUE_MIME);
        if (bibliotheque) {
          event.preventDefault();
          const position = view.posAtCoords({ left: event.clientX, top: event.clientY });
          try {
            const depot = JSON.parse(bibliotheque) as DepotBibliotheque;
            const { parentId, beforeId } = placeDepot(view.state.doc, position?.pos ?? view.state.doc.content.size, depot.niveau);
            depotRef.current?.(depot, parentId, beforeId);
          } catch (error) {
            console.error('Dépôt depuis la bibliothèque', error);
          }
          return true;
        }

        event.preventDefault();

        const jsonData = event.dataTransfer?.getData(XCCM_KNOWLEDGE_MIME);
        if (!jsonData) return false;

        try {
          const draggedItem = JSON.parse(jsonData);

          const coords = { left: event.clientX, top: event.clientY };
          const posResult = view.posAtCoords(coords);
          if (!posResult) return false;

          if (draggedItem.type === 'course') {
            // Flatten logic for Course
            const children = draggedItem.children || [];
            const tr = view.state.tr;
            let currentPos = posResult.pos;

            children.forEach((child: any) => {
              const nodeJson = transformTOCItemToNodeJson(child);
              const nodes = Array.isArray(nodeJson) ? nodeJson : [nodeJson];
              nodes.forEach(nj => {
                const node = view.state.schema.nodeFromJSON(nj);
                const finalNode = regenerateIds(node);
                tr.insert(currentPos, finalNode);
                currentPos += finalNode.nodeSize;
              });
            });
            view.dispatch(tr);
          } else {
            const contentToInsertJson = transformTOCItemToNodeJson(draggedItem);
            const node = view.state.schema.nodeFromJSON(contentToInsertJson);
            const finalNode = regenerateIds(node);

            const $pos = view.state.doc.resolve(posResult.pos);
            let insertPos = posResult.pos;

            let targetDepth = -1;
            for (let d = $pos.depth; d >= 0; d--) {
              const parent = $pos.node(d);
              const index = $pos.index(d);
              if (parent.canReplaceWith(index, index, finalNode.type)) {
                targetDepth = d;
                break;
              }
            }

            if (targetDepth !== -1) {
              if (targetDepth < $pos.depth) {
                insertPos = $pos.after(targetDepth + 1);
              }
              view.dispatch(view.state.tr.insert(insertPos, finalNode));
            } else {
              view.dispatch(view.state.tr.insert(posResult.pos, finalNode));
            }
          }
          return true;
        } catch (error) {
          console.error('Drop error:', error);
          return false;
        }
      },
      transformPasted: (slice) => {
        const nodes: PMNode[] = [];
        slice.content.forEach(node => {
          nodes.push(regenerateIds(node));
        });
        return new Slice(Fragment.fromArray(nodes), slice.openStart, slice.openEnd);
      },
    },
    onCreate: ({ editor }) => {
      onEditorReady?.(editor);
    },
  });

  const copiedNodeJsonRef = useRef<any>(null);

  React.useImperativeHandle(ref, () => ({
    handleTOCAction: (action: 'rename' | 'delete' | 'move' | 'duplicate' | 'paste' | 'copy' | 'add', itemId: string, payload?: any) => {
      if (!editor) return;

      if (action === 'add' && typeof payload === 'string') {
        // payload : type de la table des matières (« part », « section »…) ; l'élément va à la fin de itemId
        const type = typeMap[payload] as TypeElement | undefined;
        if (!type || !(ELEMENTS as readonly string[]).includes(type)) return;
        let fin: number | null = null;
        editor.state.doc.descendants((node: PMNode, pos: number) => {
          if (fin !== null) return false;
          if (node.attrs.id === itemId) fin = pos + node.nodeSize - 1;
          return fin === null;
        });
        const position = fin ?? editor.state.doc.content.size;
        const node = editor.state.schema.nodeFromJSON(elementNeuf(type, undefined, (n) => tNiv(n)));
        try {
          editor.view.dispatch(editor.state.tr.insert(position, node).scrollIntoView());
        } catch {
          toast.error(t('cannotGoHere', { type: tNiv(type).toLowerCase() }));
        }
        return;
      }

      if (action === 'rename' && typeof payload === 'string') {
        const newTitle = payload;
        editor.view.state.doc.descendants((node: PMNode, pos: number) => {
          if (node.attrs.id === itemId) {
            if (node.attrs.title !== undefined) {
              editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, 'title', newTitle));
              return false;
            }
          }
        });
      } else if (action === 'delete') {
        let deleted = false;
        editor.view.state.doc.descendants((node: PMNode, pos: number) => {
          if (deleted) return false;
          if (node.attrs.id === itemId) {
            editor.view.dispatch(editor.state.tr.delete(pos, pos + node.nodeSize));
            deleted = true;
            return false;
          }
        });

        // Hierarchical fallback match (e.g. "chapter-1-1-2")
        if (!deleted && itemId.includes('-')) {
          const hierarchyInfo: Record<string, { level: number, typeName: string }> = {
            course: { level: 0, typeName: 'heading' },
            part: { level: 1, typeName: 'partie' },
            chapter: { level: 2, typeName: 'chapitre' },
            section: { level: 3, typeName: 'section' },
            paragraph: { level: 4, typeName: 'paragraphe' },
            notion: { level: 5, typeName: 'notion' },
            exercise: { level: 6, typeName: 'exercice' }
          };

          const parts = itemId.split('-');
          const itemTypeCode = parts[0];
          const config = hierarchyInfo[itemTypeCode];

          if (config) {
            const counters = [0, 0, 0, 0, 0, 0, 0];
            editor.view.state.doc.descendants((node: PMNode, pos: number) => {
              if (deleted) return false;

              const nodeConfig = Object.values(hierarchyInfo).find(c => c.typeName === node.type.name);
              if (nodeConfig) {
                const level = nodeConfig.level;
                counters[level]++;
                for (let i = level + 1; i < counters.length; i++) counters[i] = 0;

                const currentId = `${itemTypeCode}-${counters.slice(0, config.level + 1).join('-')}`;
                if (currentId === itemId) {
                  editor.view.dispatch(editor.state.tr.delete(pos, pos + node.nodeSize));
                  deleted = true;
                  return false;
                }
              }
            });
          }
        }
      } else if (action === 'duplicate') {
        editor.view.state.doc.descendants((node: PMNode, pos: number) => {
          if (node.attrs.id === itemId) {
            const newNode = regenerateIds(node);
            const finalAttrs = { ...newNode.attrs };
            let finalContent = newNode.content;

            if (finalAttrs.title) {
              finalAttrs.title = `${finalAttrs.title} (copie)`;
            }

            if (newNode.type.name === 'heading') {
              const text = newNode.textContent;
              finalContent = (editor.state.schema as any).Fragment.fromArray([
                editor.state.schema.text(`${text} (copie)`)
              ]);
            }

            const finalNode = newNode.type.create(finalAttrs, finalContent, newNode.marks);
            editor.view.dispatch(editor.state.tr.insert(pos + node.nodeSize, finalNode));
            return false;
          }
        });
      } else if (action === 'move' && typeof payload === 'object') {
        const { targetId, position } = payload as { targetId: string, position: 'before' | 'after' | 'inside' };
        let sourcePos: number | null = null;
        let sourceNode: PMNode | null = null;
        let targetPos: number | null = null;
        let targetNode: PMNode | null = null;

        editor.view.state.doc.descendants((node: PMNode, pos: number) => {
          if (node.attrs.id === itemId) {
            sourcePos = pos;
            sourceNode = node;
          }
          if (node.attrs.id === targetId) {
            targetPos = pos;
            targetNode = node;
          }
        });

        if (sourcePos !== null && targetPos !== null && sourceNode && targetNode) {
          const tr = editor.view.state.tr;
          tr.delete(sourcePos, sourcePos + (sourceNode as PMNode).nodeSize);
          let adjustedTargetPos = targetPos as number;
          if (sourcePos < (targetPos as number)) adjustedTargetPos -= (sourceNode as PMNode).nodeSize;

          let insertPos = adjustedTargetPos;
          if (position === 'after') insertPos = adjustedTargetPos + (targetNode as PMNode).nodeSize;
          else if (position === 'inside') insertPos = adjustedTargetPos + (targetNode as PMNode).nodeSize - 1;

          tr.insert(insertPos, sourceNode);
          editor.view.dispatch(tr);
        }
      } else if (action === 'copy') {
        editor.view.state.doc.descendants((node: PMNode, pos: number) => {
          if (node.attrs.id === itemId) {
            copiedNodeJsonRef.current = node.toJSON();
            return false;
          }
        });
      } else if (action === 'paste') {
        const itemToPaste = payload;
        editor.view.state.doc.descendants((node: PMNode, pos: number) => {
          if (node.attrs.id === itemId) {
            let interimNode;
            if (copiedNodeJsonRef.current && copiedNodeJsonRef.current.attrs?.id === itemToPaste?.id) {
              interimNode = editor.state.schema.nodeFromJSON(copiedNodeJsonRef.current);
            } else {
              interimNode = editor.state.schema.nodeFromJSON(transformTOCItemToNodeJson(itemToPaste));
            }
            const finalNode = regenerateIds(interimNode);

            const $pos = editor.view.state.doc.resolve(pos + node.nodeSize - 1);
            let insertPos = pos + node.nodeSize - 1;

            let targetDepth = -1;
            for (let d = $pos.depth; d >= 0; d--) {
              const parent = $pos.node(d);
              const index = $pos.index(d);
              if (parent.canReplaceWith(index, index, finalNode.type)) {
                targetDepth = d;
                break;
              }
            }

            if (targetDepth !== -1) {
              if (targetDepth < $pos.depth) {
                insertPos = $pos.after(targetDepth + 1);
              }
              editor.view.dispatch(editor.state.tr.insert(insertPos, finalNode));
            } else {
              editor.view.dispatch(editor.state.tr.insert(pos + node.nodeSize - 1, finalNode));
            }
            return false;
          }
        });
      }
    }
  }), [editor]);

  // Listen for exercise modal open events dispatched from Chapitre/Section NodeViews
  React.useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<{ nodeId: string }>;
      // Store the target node ID — handleCreateQuickExercise will use it for direct insertion
      setTargetNodeId(customEvent.detail?.nodeId ?? null);
      setShowQuickExerciseModal(true);
    };
    window.addEventListener('xccm:open-exercise-modal', handler);
    return () => window.removeEventListener('xccm:open-exercise-modal', handler);
  }, []);

  const editorState = useEditorState({
    editor,
    selector: (ctx) => {
      if (!ctx.editor) return {
        isBold: false,
        isItalic: false,
        isUnderline: false,
        isStrike: false,
        isLink: false,
        currentHeading: 'paragraph',
      };

      // Le plus bas des éléments qui contiennent le curseur
      let currentHeading: string | number = [...ELEMENTS].reverse().find(type => ctx.editor!.isActive(type)) ?? 'paragraph';
      if (currentHeading === 'paragraph') {
        for (let level = 1; level <= 6; level++) {
          if (ctx.editor.isActive('heading', { level })) {
            currentHeading = level;
            break;
          }
        }
      }

      return {
        isBold: ctx.editor.isActive('bold'),
        isItalic: ctx.editor.isActive('italic'),
        isUnderline: ctx.editor.isActive('underline'),
        isStrike: ctx.editor.isActive('strike'),
        isLink: ctx.editor.isActive('link'),
        isAlignLeft: ctx.editor.isActive({ textAlign: 'left' }),
        isAlignCenter: ctx.editor.isActive({ textAlign: 'center' }),
        isAlignRight: ctx.editor.isActive({ textAlign: 'right' }),
        isAlignJustify: ctx.editor.isActive({ textAlign: 'justify' }),
        isBulletList: ctx.editor.isActive('bulletList'),
        isOrderedList: ctx.editor.isActive('orderedList'),
        isBlockquote: ctx.editor.isActive('blockquote'),
        isCodeBlock: ctx.editor.isActive('codeBlock'),
        currentHeading,
      };
    },
  });

  const smartInsertNode = (type: string, attrs: any = {}) => {
    if (!editor) return;
    const { state, view } = editor;
    const { schema, tr, selection } = state;
    const nodeType = schema.nodes[type];
    if (!nodeType) return;

    // Standard title if not provided
    const finalAttrs = { ...attrs };
    if (!finalAttrs.id) {
      const timestamp = Date.now();
      const sessionIdx = ++globalIdCounter;
      const entropy = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().split('-')[0]
        : Math.random().toString(36).substring(2, 11);
      finalAttrs.id = `${type}-${timestamp}-${sessionIdx}-${entropy}`;
    }

    if (!finalAttrs.title && type !== 'heading') {
      finalAttrs.title = type in LIBELLES ? tNiv(type as TypeElement) : (nodeTypeFrench[type] || t('untitled'));
    }

    // Un élément neuf est rempli jusqu'à la notion, pour qu'on puisse y écrire tout de suite
    const node = (ELEMENTS as readonly string[]).includes(type)
      ? schema.nodeFromJSON({ ...elementNeuf(type as TypeElement, finalAttrs.title, (n) => tNiv(n)), attrs: finalAttrs })
      : nodeType.createAndFill(finalAttrs);
    if (!node) return;

    const $pos = selection.$from;
    let targetDepth = -1;

    // Look for a depth that accepts this node type
    for (let d = $pos.depth; d >= 0; d--) {
      const parent = $pos.node(d);
      const index = $pos.index(d);
      if (parent.canReplaceWith(index, index, nodeType)) {
        targetDepth = d;
        break;
      }
    }

    if (targetDepth !== -1) {
      let insertPos = selection.from;
      // If we are nested too deep, insert after the current node at the target depth
      if (targetDepth < $pos.depth) {
        insertPos = $pos.after(targetDepth + 1);
      }
      tr.insert(insertPos, node);
      // On place le curseur dans le premier bloc de texte du nouvel élément (le paragraphe
      // de sa notion). Sans cela, une sélection « tout le document » (AllSelection, qu'on
      // obtient en cliquant dans un éditeur vide) reste active et couvre la nouvelle
      // structure : la première lettre tapée remplacerait alors tout le document.
      let cible = node.isTextblock ? insertPos + 1 : -1;
      node.descendants((enfant, decalage) => {
        if (cible !== -1) return false;
        if (enfant.isTextblock) { cible = insertPos + 1 + decalage + 1; return false; }
        return true;
      });
      tr.setSelection(cible !== -1
        ? TextSelection.create(tr.doc, cible)
        : TextSelection.near(tr.doc.resolve(Math.min(insertPos + node.nodeSize, tr.doc.content.size))));
      view.dispatch(tr.scrollIntoView());
      view.focus();
    } else {
      // Fallback: standard Tiptap insertion which might split (but usually schema forbids it now)
      editor.chain().focus().insertContent(node.toJSON()).run();
    }
  };

  const imageInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const url = e.target?.result as string;
        editor?.chain().focus().setImage({ src: url }).run();
      };
      reader.readAsDataURL(file);
    }
  };

  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  const handleCreateQuickExercise = (data: { title: string; type: QuestionType; questions: QuestionData[] }) => {
    if (!editor) return;

    const { title, type, questions } = data;

    // Formatting the exercise content as TipTap nodes
    const questionsItems = questions.map((q) => {
      const itemContent: any[] = [
        {
          type: 'paragraph',
          content: [{
            type: 'text',
            text: q.text
          }]
        }
      ];

      // If MCQ, add the options as an ordered list (for alpha numbering a, b, c...)
      if (type === 'MULTIPLE_CHOICE' && q.options && q.options.length > 0) {
        itemContent.push({
          type: 'orderedList',
          content: q.options.filter((opt: string) => opt.trim() !== '').map((opt: string) => ({
            type: 'listItem',
            content: [{
              type: 'paragraph',
              content: [{ type: 'text', text: opt }]
            }]
          }))
        });
      }

      return {
        type: 'listItem',
        content: itemContent
      };
    });

    const exerciseNode = {
      type: 'exercice',
      attrs: {
        id: `exercice-${Date.now()}`,
        title: title,
      },
      content: [{
        type: 'orderedList',
        content: questionsItems
      }]
    };

    // Build the ProseMirror node from the JSON definition
    const { state, view } = editor;
    const { schema, tr, selection } = state;
    const nodeType = schema.nodes['exercice'];
    if (!nodeType) return;

    const timestamp = Date.now();
    const sessionIdx = ++globalIdCounter;
    const entropy = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().split('-')[0]
      : Math.random().toString(36).substring(2, 11);

    const exerciceNodeJson = {
      type: 'exercice',
      attrs: {
        id: `exercice-${timestamp}-${sessionIdx}-${entropy}`,
        title: title,
      },
      content: [{
        type: 'orderedList',
        content: questionsItems
      }]
    };

    const pmNode = state.schema.nodeFromJSON(exerciceNodeJson);

    if (targetNodeId) {
      // ── DIRECT BY-ID INSERTION ──────────────────────────────────────────
      // The exercise was triggered from a Chapitre/Section NodeView button.
      // We insert directly as the last child of that node, regardless of
      // where the cursor is. This bypasses smartInsertNode which would always
      // pick the nearest ancestor (often a paragraphe).
      let inserted = false;
      editor.state.doc.descendants((node, pos) => {
        if (inserted) return false;
        if (node.attrs.id === targetNodeId) {
          // pos + nodeSize - 1 is the position just inside the closing tag
          const insertPos = pos + node.nodeSize - 1;
          try {
            view.dispatch(tr.insert(insertPos, pmNode).scrollIntoView());
            inserted = true;
          } catch (_) {
            // Fallback to cursor-based if the position is invalid
          }
          return false;
        }
      });
      setTargetNodeId(null);
      if (inserted) return;
    }

    // ── CURSOR-BASED SMART INSERTION (toolbar button) ──────────────────────
    // Walk up ancestors from cursor to find the nearest node that accepts exercice
    const $pos = selection.$from;
    let targetDepth = -1;
    for (let d = $pos.depth; d >= 0; d--) {
      const parent = $pos.node(d);
      const index = $pos.index(d);
      if (parent.canReplaceWith(index, index, nodeType)) {
        targetDepth = d;
        break;
      }
    }

    if (targetDepth !== -1) {
      let insertPos = selection.from;
      if (targetDepth < $pos.depth) {
        insertPos = $pos.after(targetDepth + 1);
      }
      view.dispatch(tr.insert(insertPos, pmNode).scrollIntoView());
    } else {
      // Fallback: try a generic insertContent as last resort
      editor.chain().focus().insertContent(exerciceNodeJson).run();
    }
  };

  const ToolbarButton = ({
    onClick,
    children,
    title,
    isActive = false
  }: {
    onClick: () => void;
    children: React.ReactNode;
    title: string;
    isActive?: boolean;
  }) => (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-2 rounded transition-colors ${isActive
        ? 'bg-purple-600 text-white hover:bg-purple-700'
        : 'hover:bg-gray-200 dark:hover:bg-gray-700'
        }`}
      title={title}
    >
      {children}
    </button>
  );

  const Separator = () => (
    <div className="w-px h-8 bg-gray-300 dark:bg-gray-600 mx-2" />
  );

  const HeadingDropdown = () => {
    const currentOption = headingOptions.find(
      opt => opt.value === editorState?.currentHeading
    ) || headingOptions[0];

    const handleChange = (value: string | number) => {
      if (value === 'paragraph') {
        editor?.chain().focus().setParagraph().run();
      } else if (typeof value === 'string' && (ELEMENTS as readonly string[]).includes(value)) {
        smartInsertNode(value);
      } else if (typeof value === 'number' && value === 1) {
        smartInsertNode('heading', { level: 1 });
      } else if (typeof value === 'number') {
        editor?.chain().focus().toggleHeading({ level: value as any }).run();
      }
    };

    return (
      <select
        value={currentOption.value}
        onChange={(e) => {
          const val = e.target.value;
          const parsedVal = !isNaN(Number(val)) ? parseInt(val) : val;
          handleChange(parsedVal);
        }}
        className="px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm dark:text-gray-100!"
        style={{ color: currentOption.color }}
      >
        {headingOptions.map(option => (
          <option
            key={option.value}
            value={option.value}
            style={{ color: option.color }}
            className="dark:text-gray-100!"
          >
            {option.label}
          </option>
        ))}
      </select>
    );
  };

  const FontDropdown = () => {
    return (
      <select
        value={editor?.getAttributes('textStyle').fontFamily || ''}
        onChange={(e) => {
          const value = e.target.value;
          if (value === '') {
            editor?.chain().focus().unsetFontFamily().run();
          } else {
            editor?.chain().focus().setFontFamily(value).run();
          }
        }}
        className="px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm w-32"
        title={t('fontFamily')}
      >
        <option value="">{t('defaultFont')}</option>
        {fontOptions.map(option => (
          <option key={option.value} value={option.value} style={{ fontFamily: option.value }}>
            {option.label}
          </option>
        ))}
      </select>
    );
  };

  return (
    <>
      <div className="w-full h-full flex flex-col bg-white dark:bg-gray-900">

        {/* Toolbar */}
        <div id="editor-toolbar" className="border-b border-gray-300 dark:border-gray-700 p-2 bg-gray-100 dark:bg-gray-800">
          <div className="flex gap-2 items-center flex-wrap">
            <HeadingDropdown />
            <FontDropdown />

            < Separator />

            {/* Text Formatting */}
            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleBold().run()}
              title={t('bold')}
              isActive={editorState?.isBold}
            >
              <strong>B</strong>
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              title={t('italic')}
              isActive={editorState?.isItalic}
            >
              <em>I</em>
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
              title={t('underline')}
              isActive={editorState?.isUnderline}
            >
              <FaUnderline />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleStrike().run()}
              title={t('strike')}
              isActive={editorState?.isStrike}
            >
              <FaStrikethrough />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().clearNodes().unsetAllMarks().run()}
              title={t('clearFormatting')}
              isActive={false}
            >
              <FaRemoveFormat />
            </ToolbarButton>

            <Separator />

            {/* Text Color */}
            <div className="flex items-center">
              <label className="cursor-pointer p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded flex items-center justify-center text-gray-700 dark:text-gray-300" title={t('textColor')}>
                <FaFont className="mr-1" />
                <input
                  type="color"
                  onChange={(e) => editor?.chain().focus().setColor(e.target.value).run()}
                  className="w-0 h-0 opacity-0 absolute"
                  suppressHydrationWarning
                />
                <div className="w-4 h-4 rounded border border-gray-300 shadow-sm" style={{ backgroundColor: editor?.getAttributes('textStyle').color || '#000000' }}></div>
              </label>
            </div>

            {/* Highlight Color */}
            <div className="flex items-center">
              <label className="cursor-pointer p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded flex items-center justify-center text-gray-700 dark:text-gray-300" title={t('highlightColor')}>
                <FaHighlighter className="mr-1" />
                <input
                  type="color"
                  onChange={(e) => editor?.chain().focus().toggleHighlight({ color: e.target.value }).run()}
                  className="w-0 h-0 opacity-0 absolute"
                  suppressHydrationWarning
                />
                <div className="w-4 h-4 rounded border border-gray-300 shadow-sm" style={{ backgroundColor: editor?.getAttributes('highlight').color || 'transparent' }}></div>
              </label>
            </div>

            <Separator />

            {/* Image Upload */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
              suppressHydrationWarning
            />

            <ToolbarButton
              onClick={() => imageInputRef.current?.click()}
              title={t('insertImage')}
              isActive={false}
            >
              <FaImage />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().setMath().run()}
              title={t('insertEquation')}
              isActive={editor?.isActive('math')}
            >
              <div className="flex items-center gap-1">
                <Sigma size={16} />
                <span className="text-xs font-bold hidden xl:inline">{t('equation')}</span>
              </div>
            </ToolbarButton>

            <ToolbarButton
              onClick={() => setShowQuickExerciseModal(true)}
              title={t('quickExercise')}
              isActive={false}
            >
              <div className="flex items-center gap-1">
                <FaListOl size={16} />
                <span className="text-xs font-bold hidden xl:inline">{t('exercise')}</span>
              </div>
            </ToolbarButton>

            <ToolbarButton
              onClick={() => {
                const previousUrl = editor?.getAttributes('link').href;
                setLinkUrl(previousUrl || '');
                setShowLinkModal(true);
              }}
              title={t('insertLink')}
              isActive={editorState?.isLink}
            >
              <FaLink />
            </ToolbarButton>

            {editor?.isActive('link') && (
              <ToolbarButton
                onClick={() => editor?.chain().focus().unsetLink().run()}
                title={t('removeLink')}
                isActive={false}
              >
                <FaUnlink />
              </ToolbarButton>
            )}

            <Separator />

            {/* Text Alignment */}
            <ToolbarButton
              onClick={() => editor?.chain().focus().setTextAlign('left').run()}
              title={t('alignLeft')}
              isActive={editorState?.isAlignLeft}
            >
              <FaAlignLeft />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().setTextAlign('center').run()}
              title={t('alignCenter')}
              isActive={editorState?.isAlignCenter}
            >
              <FaAlignCenter />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().setTextAlign('right').run()}
              title={t('alignRight')}
              isActive={editorState?.isAlignRight}
            >
              <FaAlignRight />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
              title={t('alignJustify')}
              isActive={editorState?.isAlignJustify}
            >
              <FaAlignJustify />
            </ToolbarButton>

            <Separator />

            {/* Lists */}
            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              title={t('bulletList')}
              isActive={editorState?.isBulletList}
            >
              <FaListUl />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
              title={t('numberedList')}
              isActive={editorState?.isOrderedList}
            >
              <FaListOl />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleBlockquote().run()}
              title={t('blockquote')}
              isActive={editorState?.isBlockquote}
            >
              <FaQuoteLeft />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
              title={t('codeBlock')}
              isActive={editorState?.isCodeBlock}
            >
              <FaCode />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().setHorizontalRule().run()}
              title={t('horizontalRule')}
              isActive={false}
            >
              <FaMinus />
            </ToolbarButton>

            <Separator />

            {/* Indentation */}
            <ToolbarButton
              onClick={() => {
                // Check if in list
                if (editor?.isActive('bulletList') || editor?.isActive('orderedList')) {
                  editor?.chain().focus().sinkListItem('listItem').run();
                }
              }}
              title={t('indent')}
              isActive={false}
            >
              <FaIndent />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => {
                // Check if in list
                if (editor?.isActive('bulletList') || editor?.isActive('orderedList')) {
                  editor?.chain().focus().liftListItem('listItem').run();
                }
              }}
              title={t('outdent')}
              isActive={false}
            >
              <FaOutdent />
            </ToolbarButton>

            <Separator />

            {/* History */}
            <ToolbarButton
              onClick={() => editor?.chain().focus().undo().run()}
              title={t('undo')}
              isActive={false}
            >
              <FaUndo />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().redo().run()}
              title={t('redo')}
              isActive={false}
            >
              <FaRedo />
            </ToolbarButton>

          </div>
        </div>

        {/* Editor Area */}
        {/* mx-auto plutôt que justify-center : une page plus large que l'écran (téléphone) reste visible en entier par défilement */}
        <div className="flex-1 p-2 sm:p-8 overflow-auto bg-gray-100 dark:bg-gray-900 flex items-start">
          <div
            className="mx-auto shrink-0 bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700 transition-all duration-200 origin-top"
            style={{
              width: `${21 * (zoom / 100)}cm`,
              minHeight: `${29.7 * (zoom / 100)}cm`,
              fontFamily: 'Arial, sans-serif',
              transform: `scale(1)`
            }}
            onClick={() => editor?.chain().focus().run()}
          >
            <div
              id="xccm-editor-page"
              className="relative"
              style={{
                transform: `scale(${zoom / 100})`,
                transformOrigin: 'top left',
                width: '21cm',
                height: 'auto'
              }}
              onDragOver={(e) => e.preventDefault()}
            >
              <EditorContent editor={editor} className="min-h-[29.7cm] p-8 outline-none" />
              {children}
            </div>
          </div>
        </div>
        {/* Status Bar - Zoom & Info */}
        <div className="h-10 flex-none bg-gray-50 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between px-6 text-xs text-gray-500 dark:text-gray-400">
          <div className="flex items-center gap-4">
            <span className="font-medium">{t('editorName')}</span>
            <div className="w-px h-4 bg-gray-300 dark:bg-gray-600" />
            <span>{t('a4Layout')}</span>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleZoomOut}
                title={t('zoomOut')}
                aria-label={t('zoomOut')}
                className="hover:text-purple-600 transition-colors"
              >
                <FaSearchMinus size={14} />
              </button>

              <input
                type="range"
                min="50"
                max="200"
                step="5"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-32 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-600"
              />

              <button
                type="button"
                onClick={handleZoomIn}
                title={t('zoomIn')}
                aria-label={t('zoomIn')}
                className="hover:text-purple-600 transition-colors"
              >
                <FaSearchPlus size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleZoomReset}
              className="min-w-[45px] font-bold hover:text-purple-600 transition-colors text-right"
              title={t('resetZoom')}
            >
              {zoom}%
            </button>
          </div>
        </div>
      </div>
      {/* Link Modal */}
      {showLinkModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-xl w-96">
            <h3 className="text-lg font-semibold mb-4 dark:text-white">{t('insertLink')}</h3>
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full px-3 py-2 border rounded dark:bg-gray-700 dark:text-white mb-4"
              autoFocus
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="px-4 py-2 rounded bg-gray-200 dark:bg-gray-600 hover:bg-gray-300"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (linkUrl) {
                    editor?.chain().focus().setLink({ href: linkUrl }).run();
                  }
                  setShowLinkModal(false);
                  setLinkUrl('');
                }}
                className="px-4 py-2 rounded bg-purple-600 text-white hover:bg-purple-700"
              >
                {t('insert')}
              </button>
            </div>
          </div>
        </div>
      )}

      <QuickExerciseModal
        isOpen={showQuickExerciseModal}
        onClose={() => setShowQuickExerciseModal(false)}
        onSave={handleCreateQuickExercise}
      />
    </>
  );
});

export default MainEditor;
