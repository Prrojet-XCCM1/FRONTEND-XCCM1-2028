'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { ErreurImage, type CodeErreurImage } from '@/lib/services/FichiersService';

const CODES: readonly string[] = ['format', 'tooBig', 'notSaved', 'unreadable'] satisfies CodeErreurImage[];

/**
 * Le texte d'une erreur d'image dans la langue de la page : une ErreurImage, ou le code rendu par validerImage.
 * Un message du serveur est gardé tel quel ; sans rien d'utilisable, le texte par défaut.
 */
export function useTexteErreurImage() {
  const t = useTranslations('imageUploader.errors');
  return useCallback((e: unknown, defaut: string): string => {
    if (e instanceof ErreurImage) return t(e.code);
    if (typeof e === 'string' && CODES.includes(e)) return t(e as CodeErreurImage);
    return e instanceof Error && e.message ? e.message : defaut;
  }, [t]);
}
