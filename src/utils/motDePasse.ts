/**
 * Règle du mot de passe fort : 8 caractères minimum, une majuscule, un chiffre et un caractère spécial
 * (ni lettre, ni chiffre, ni espace), 72 octets maximum (limite de BCrypt côté serveur).
 * Même règle que @MotDePasseFort dans le backend, qui la vérifie aussi. À n'utiliser que là où un mot de passe
 * est choisi, jamais à la connexion : les anciens comptes seraient bloqués.
 */
const LONGUEUR_MIN = 8;
const OCTETS_MAX = 72;

/** Clé du message à afficher, sous « auth.motDePasse » dans les traductions. */
export type ErreurMotDePasse = 'tropFaible' | 'tropLong';

/** La raison du refus, ou null si le mot de passe convient. */
export const erreurMotDePasse = (motDePasse: string): ErreurMotDePasse | null => {
  if (new TextEncoder().encode(motDePasse).length > OCTETS_MAX) return 'tropLong';

  const fort =
    motDePasse.length >= LONGUEUR_MIN &&
    /\p{Uppercase}/u.test(motDePasse) &&
    /\p{Nd}/u.test(motDePasse) &&
    /[^\p{L}\p{Nd}\s]/u.test(motDePasse);
  return fort ? null : 'tropFaible';
};
