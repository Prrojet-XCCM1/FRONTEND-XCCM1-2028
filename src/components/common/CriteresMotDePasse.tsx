'use client';

import { useTranslations } from 'next-intl';
import { FaCheck, FaCircle } from 'react-icons/fa';
import { CRITERES, criteresMotDePasse } from '@/utils/motDePasse';

/**
 * Les critères du mot de passe fort, sous le champ où on le choisit : chacun passe au vert, coché, dès qu'il est
 * rempli. À n'afficher que là où un mot de passe est choisi (inscription, réinitialisation, création de compte),
 * jamais à la connexion.
 */
export default function CriteresMotDePasse({ motDePasse, className = '' }: { motDePasse: string; className?: string }) {
  const t = useTranslations('auth.motDePasse');
  const c = criteresMotDePasse(motDePasse);

  return (
    <div className={className}>
      <ul aria-label={t('titreCriteres')} className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {CRITERES.map((critere) => (
          <li
            key={critere}
            className={`flex items-center gap-1.5 transition-colors ${
              c[critere] ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            {c[critere] ? (
              <FaCheck aria-hidden className="shrink-0" size={10} />
            ) : (
              <FaCircle aria-hidden className="shrink-0 opacity-40" size={6} />
            )}
            <span>{t(`criteres.${critere}`)}</span>
            <span className="sr-only">{c[critere] ? t('rempli') : t('manquant')}</span>
          </li>
        ))}
      </ul>
      {c.tropLong && <p className="mt-1 text-xs text-red-500 dark:text-red-400">{t('tropLong')}</p>}
    </div>
  );
}
