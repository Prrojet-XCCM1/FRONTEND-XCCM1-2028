/**
 * Bloc d'une partie, d'un chapitre, d'une section ou d'un paragraphe : titre et introduction modifiables, puis ce que
 * l'élément contient. Remplace les quatre composants presque identiques d'avant.
 */

import React, { useLayoutEffect, useRef } from 'react';
import { NodeViewContent, NodeViewWrapper, NodeViewProps } from '@tiptap/react';
import { useTranslations } from 'next-intl';
import { APPARENCES, COULEURS, NIVEAU_SUIVANT, Niveau, elementNeuf } from './niveaux';

type Conteneur = Exclude<Niveau, 'notion'>;

/** Couleur en rgba, pour le fond très léger du bloc. */
const teinte = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

const ajuster = (zone: HTMLTextAreaElement | null) => {
  if (!zone) return;
  zone.style.height = 'auto';
  zone.style.height = `${zone.scrollHeight}px`;
};

export default function NiveauNodeView({ node, updateAttributes, editor, getPos }: NodeViewProps) {
  const niveau = node.type.name as Conteneur;
  const couleur = COULEURS[niveau];
  const apparence = APPARENCES[niveau];
  const t = useTranslations('editor.niveauVue');
  const tNiv = useTranslations('editor.niveaux');
  const suivant = NIVEAU_SUIVANT[niveau];

  const titleRef = useRef<HTMLTextAreaElement>(null);
  const introRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const timeout = setTimeout(() => {
      ajuster(titleRef.current);
      ajuster(introRef.current);
    }, 0);
    return () => clearTimeout(timeout);
  }, [node.attrs.title, node.attrs.introduction]);

  /** Un élément vide (venu du serveur, ou vidé) n'offre aucune place au curseur : ce bouton le remplit. */
  const remplir = () => {
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    if (pos === undefined || !suivant) return;
    editor.chain().focus().insertContentAt(pos + 1, elementNeuf(suivant, undefined, (n) => tNiv(n))).run();
  };

  const bouton: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '4px 12px',
    fontSize: '12px',
    fontWeight: 600,
    color: apparence.titre,
    border: `1px dashed ${teinte(couleur, 0.6)}`,
    borderRadius: '6px',
    background: 'transparent',
    cursor: 'pointer',
    opacity: 0.7,
    transition: 'opacity 0.15s',
  };

  const zoneTexte: React.CSSProperties = {
    display: 'block',
    width: '100%',
    border: 'none',
    outline: 'none',
    backgroundColor: 'transparent',
    resize: 'none',
    overflow: 'hidden',
    minHeight: '1.2em',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    padding: 0,
  };

  const dansEditeur = typeof window !== 'undefined' && window.location.pathname.includes('editor');

  return (
    <NodeViewWrapper
      className={`${niveau}-node`}
      data-id={node.attrs.id}
      style={{
        position: 'relative',
        border: '1px solid transparent',
        borderLeft: `4px solid ${couleur}`,
        backgroundColor: teinte(couleur, 0.05),
        padding: '16px',
        margin: '16px 0',
        borderRadius: '0 4px 4px 0',
        maxWidth: '100%',
        overflow: 'visible',
      }}
    >
      <div contentEditable={false} className="flex flex-col gap-1 mb-2">
        <span
          className="select-none text-[10px] font-bold uppercase tracking-wider"
          style={{ color: couleur }}
        >
          {tNiv(niveau)}
        </span>
        <textarea
          ref={titleRef}
          value={node.attrs.title ?? ''}
          onChange={(e) => {
            updateAttributes({ title: e.target.value });
            ajuster(e.target);
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          rows={1}
          style={{
            ...zoneTexte,
            fontSize: `${apparence.taille}px`,
            fontWeight: 'bold',
            lineHeight: '1.3',
            // La couleur vient de .titre-niveau (globals.css) : plus claire en mode sombre
            ['--titre-clair' as string]: apparence.titre,
            ['--titre-sombre' as string]: apparence.titreSombre,
            margin: 0,
          }}
          className={`node-${niveau}-input titre-niveau placeholder-gray-400`}
          placeholder={t(`titre.${niveau}`)}
        />
        <textarea
          ref={introRef}
          value={node.attrs.introduction ?? ''}
          onChange={(e) => {
            updateAttributes({ introduction: e.target.value });
            ajuster(e.target);
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          rows={1}
          style={{
            ...zoneTexte,
            fontSize: '17px',
            lineHeight: '1.6',
            margin: '10px 0 0 0',
            fontFamily: 'inherit',
          }}
          className="text-gray-800 dark:text-gray-200 placeholder-gray-400"
          placeholder={t(`intro.${niveau}`)}
        />
      </div>

      <NodeViewContent className="content" />

      {dansEditeur && editor.isEditable && (
        <div contentEditable={false} style={{ marginTop: '8px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          {node.childCount === 0 && suivant && (
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                remplir();
              }}
              style={bouton}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.7')}
              title={t(`ajouter.${suivant}`)}
            >
              ＋ {tNiv(suivant)}
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              window.dispatchEvent(new CustomEvent('xccm:open-exercise-modal', { detail: { nodeId: node.attrs.id } }));
            }}
            style={bouton}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.7')}
            title={t('ajouterExercice')}
          >
            ＋ {tNiv('exercice')}
          </button>
        </div>
      )}
    </NodeViewWrapper>
  );
}
