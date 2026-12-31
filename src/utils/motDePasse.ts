/**
 * Règle du mot de passe fort : 8 caractères minimum, une majuscule, un chiffre et un caractère spécial
 * (ni lettre, ni chiffre, ni espace), 72 octets maximum (limite de BCrypt côté serveur).
 * Même règle que @MotDePasseFort dans le backend, qui la vérifie aussi. À n'utiliser que là où un mot de passe
 * est choisi, jamais à la connexion : les anciens comptes seraient bloqués.
 */
const LONGUEUR_MIN = 8;
const OCTETS_MAX = 72;

/** Les quatre critères, dans l'ordre où ils s'affichent sous le champ (clés sous « auth.motDePasse.criteres »). */
export const CRITERES = ['longueur', 'majuscule', 'chiffre', 'special'] as const;
export type Critere = (typeof CRITERES)[number];

/** Chaque critère, rempli ou non, et si le mot de passe dépasse la limite de BCrypt. */
export const criteresMotDePasse = (motDePasse: string): Record<Critere, boolean> & { tropLong: boolean } => ({
  longueur: motDePasse.length >= LONGUEUR_MIN,
  majuscule: /\p{Uppercase}/u.test(motDePasse),
  chiffre: /\p{Nd}/u.test(motDePasse),
  special: /[^\p{L}\p{Nd}\s]/u.test(motDePasse),
  tropLong: new TextEncoder().encode(motDePasse).length > OCTETS_MAX,
});

/** Clé du message à afficher, sous « auth.motDePasse » dans les traductions. */
export type ErreurMotDePasse = 'tropFaible' | 'tropLong';

/** La raison du refus, ou null si le mot de passe convient. */
export const erreurMotDePasse = (motDePasse: string): ErreurMotDePasse | null => {
  const c = criteresMotDePasse(motDePasse);
  if (c.tropLong) return 'tropLong';
  return CRITERES.every((k) => c[k]) ? null : 'tropFaible';
};
