// src/proxy.ts
import { NextRequest, NextResponse } from 'next/server';
import createIntlMiddleware from 'next-intl/middleware';
import { locales, defaultLocale, isValidLocale } from './i18n/config';

const intlMiddleware = createIntlMiddleware({
  locales,
  defaultLocale,
  localeDetection: true
});

/** Lit le contenu du jeton sans vérifier sa signature : le backend la vérifie à chaque appel. */
function decodeJWT(token: string) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

/** Sépare la langue du reste de l'adresse : /fr/etudashboard donne fr et /etudashboard. */
function decouper(pathname: string): { langue: string | null; chemin: string } {
  const premier = pathname.split('/')[1];
  if (isValidLocale(premier)) {
    return { langue: premier, chemin: pathname.slice(premier.length + 1) || '/' };
  }
  return { langue: null, chemin: pathname };
}

const commencePar = (chemin: string, debut: string) => chemin === debut || chemin.startsWith(`${debut}/`);

/**
 * Garde les pages réservées, avec ou sans langue dans l'adresse. Avant, /fr/etudashboard n'était jamais vérifiée,
 * seule /etudashboard l'était. Ce n'est qu'un premier filtre : chaque page et l'API vérifient aussi les droits.
 */
export function proxy(request: NextRequest) {
  const response = intlMiddleware(request);

  const { pathname, search } = request.nextUrl;
  const { langue: langueAdresse, chemin } = decouper(pathname);
  const cookieLangue = request.cookies.get('NEXT_LOCALE')?.value;
  const langue = langueAdresse ?? (isValidLocale(cookieLangue) ? cookieLangue : defaultLocale);

  const vers = (cible: string) => new URL(`/${langue}${cible}`, request.url);

  const isAdminLogin = chemin === '/admindashboard/login';
  const isAuthPage = chemin === '/login' || chemin === '/register' || isAdminLogin;
  const isDashboardStudent = commencePar(chemin, '/etudashboard');
  const isDashboardAdmin = commencePar(chemin, '/admindashboard') && !isAdminLogin;
  const isDashboardTeacher = commencePar(chemin, '/profdashboard') || commencePar(chemin, '/editor');
  const isProtected = isDashboardStudent || isDashboardTeacher || isDashboardAdmin || commencePar(chemin, '/forum');

  /** Vers la connexion, avec l'adresse demandée pour y revenir ensuite. */
  const versConnexion = () => {
    const url = vers(isDashboardAdmin ? '/admindashboard/login' : '/login');
    url.searchParams.set('callbackUrl', `${pathname}${search}`);
    return url;
  };

  const token = request.cookies.get('authToken')?.value;
  if (!token) {
    return isProtected ? NextResponse.redirect(versConnexion()) : response;
  }

  const payload = decodeJWT(token);
  const isExpired = payload?.exp ? Date.now() >= payload.exp * 1000 : true;
  if (!payload || isExpired) {
    if (isProtected) {
      const redirectRes = NextResponse.redirect(versConnexion());
      redirectRes.cookies.delete('authToken');
      return redirectRes;
    }
    return response;
  }

  const role = String(payload.role || '').toUpperCase();
  const isAdmin = role.includes('ADMIN');
  const isTeacher = role.includes('TEACHER') || role.includes('PROFESSOR');
  const isStudent = role.includes('STUDENT');
  const dashboard = isAdmin ? '/admindashboard' : isTeacher ? '/profdashboard' : '/etudashboard';

  // Déjà connecté : la page de connexion mène au tableau de bord
  if (isAuthPage) {
    return NextResponse.redirect(vers(dashboard));
  }

  if ((isDashboardStudent && !isStudent)
      || (isDashboardTeacher && !isTeacher && !isAdmin)
      || (isDashboardAdmin && !isAdmin)) {
    return NextResponse.redirect(vers(dashboard));
  }

  return response;
}

export const config = {
  matcher: [
    '/',
    '/(fr|en)/:path*',
    '/((?!api|_next|_vercel|fichiers|uploads|.*\\..*).*)'
  ],
};
