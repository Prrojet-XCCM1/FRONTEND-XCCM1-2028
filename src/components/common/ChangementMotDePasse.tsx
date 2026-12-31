'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import toast from 'react-hot-toast';
import { FaEye, FaEyeSlash, FaKey, FaLock } from 'react-icons/fa';
import CriteresMotDePasse from '@/components/common/CriteresMotDePasse';
import { MotDePasseService } from '@/lib/services/MotDePasseService';
import { getApiErrorMessage } from '@/utils/apiError';
import { erreurMotDePasse } from '@/utils/motDePasse';

type Champ = 'actuel' | 'nouveau' | 'confirmation';
const VIDE: Record<Champ, string> = { actuel: '', nouveau: '', confirmation: '' };

/**
 * Carte « Changer mon mot de passe » des pages de profil (étudiant, enseignant, administrateur). Le serveur refait
 * toutes les vérifications ; celles d'ici évitent seulement un aller-retour.
 */
export default function ChangementMotDePasse({ className = '' }: { className?: string }) {
  const t = useTranslations('auth.changementMotDePasse');
  const tMotDePasse = useTranslations('auth.motDePasse');
  const [valeurs, setValeurs] = useState(VIDE);
  const [erreurs, setErreurs] = useState<Partial<Record<Champ | 'serveur', string>>>({});
  const [visibles, setVisibles] = useState<Record<Champ, boolean>>({ actuel: false, nouveau: false, confirmation: false });
  const [envoi, setEnvoi] = useState(false);

  const verifier = () => {
    const e: Partial<Record<Champ, string>> = {};
    if (!valeurs.actuel) e.actuel = t('obligatoire');
    const faiblesse = erreurMotDePasse(valeurs.nouveau);
    if (!valeurs.nouveau) e.nouveau = t('obligatoire');
    else if (faiblesse) e.nouveau = tMotDePasse(faiblesse);
    else if (valeurs.nouveau === valeurs.actuel) e.nouveau = t('identique');
    if (!valeurs.confirmation) e.confirmation = t('obligatoire');
    else if (valeurs.confirmation !== valeurs.nouveau) e.confirmation = t('differents');
    setErreurs(e);
    return Object.keys(e).length === 0;
  };

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    if (envoi || !verifier()) return;
    setEnvoi(true);
    try {
      await MotDePasseService.changer({
        currentPassword: valeurs.actuel,
        newPassword: valeurs.nouveau,
        confirmPassword: valeurs.confirmation,
      });
      setValeurs(VIDE);
      setErreurs({});
      toast.success(t('succes'));
    } catch (err) {
      const message = getApiErrorMessage(err, t('echec'));
      setErreurs({ serveur: message });
      toast.error(message);
    } finally {
      setEnvoi(false);
    }
  };

  const champ = (nom: Champ, autocomplete: string) => (
    <div className="space-y-1.5">
      <label htmlFor={`mdp-${nom}`} className="text-sm font-semibold text-gray-700 dark:text-gray-300">
        {t(`champs.${nom}`)}
      </label>
      <div className="relative">
        <FaLock aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          id={`mdp-${nom}`}
          type={visibles[nom] ? 'text' : 'password'}
          autoComplete={autocomplete}
          value={valeurs[nom]}
          onChange={(e) => setValeurs((v) => ({ ...v, [nom]: e.target.value }))}
          aria-invalid={Boolean(erreurs[nom])}
          aria-describedby={erreurs[nom] ? `mdp-${nom}-erreur` : undefined}
          disabled={envoi}
          className={`w-full rounded-lg border ${erreurs[nom] ? 'border-red-500' : 'border-gray-300 dark:border-gray-700'} bg-white dark:bg-gray-900 text-gray-900 dark:text-white pl-10 pr-10 py-2.5 text-sm focus:ring-2 focus:ring-purple-500 outline-none transition-all`}
        />
        <button
          type="button"
          onClick={() => setVisibles((v) => ({ ...v, [nom]: !v[nom] }))}
          aria-label={visibles[nom] ? t('masquer') : t('afficher')}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-purple-600 transition-colors"
        >
          {visibles[nom] ? <FaEyeSlash /> : <FaEye />}
        </button>
      </div>
      {nom === 'nouveau' && <CriteresMotDePasse motDePasse={valeurs.nouveau} className="pt-1" />}
      {erreurs[nom] && (
        <p id={`mdp-${nom}-erreur`} className="text-sm text-red-500 dark:text-red-400">{erreurs[nom]}</p>
      )}
    </div>
  );

  return (
    <section
      aria-labelledby="titre-changement-mdp"
      className={`bg-white dark:bg-gray-800 rounded-2xl p-6 sm:p-8 shadow-sm dark:shadow-gray-900/50 border border-purple-200 dark:border-gray-700 ${className}`}
    >
      <h3 id="titre-changement-mdp" className="text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
        <FaKey aria-hidden className="text-purple-600 dark:text-purple-400" />
        {t('titre')}
      </h3>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-5">{t('description')}</p>

      <form onSubmit={envoyer} noValidate className="space-y-4 max-w-md">
        {champ('actuel', 'current-password')}
        {champ('nouveau', 'new-password')}
        {champ('confirmation', 'new-password')}
        {erreurs.serveur && <p role="alert" className="text-sm text-red-500 dark:text-red-400">{erreurs.serveur}</p>}
        <button
          type="submit"
          disabled={envoi}
          className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-semibold px-6 py-2.5 rounded-xl transition-all disabled:opacity-50"
        >
          {envoi ? t('envoi') : t('valider')}
        </button>
      </form>
    </section>
  );
}
