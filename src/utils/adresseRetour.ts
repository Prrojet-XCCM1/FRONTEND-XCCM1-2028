/**
 * Adresse où revenir après la connexion (paramètre callbackUrl), seulement si elle reste sur le site :
 * « //autre-site.com » ou « https://... » mèneraient ailleurs avec la confiance que l'on porte au site.
 */
export function adresseRetour(valeur: string | null | undefined): string | null {
  if (!valeur || !valeur.startsWith('/') || valeur.startsWith('//') || valeur.startsWith('/\\')) {
    return null;
  }
  return valeur;
}
