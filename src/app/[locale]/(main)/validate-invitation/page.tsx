'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Loader2, MailX, PenSquare } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { ApercuInvitation, InvitationsService } from '@/lib/services/InvitationsService';

type Erreur = { status?: number; body?: { message?: string } };

/**
 * Page du lien envoyé par e-mail à qui est invité à éditer un cours. Un visiteur voit l'invitation, puis se connecte
 * ou crée son compte avec l'adresse invitée et revient ici pour accepter.
 */
function Invitation() {
    const t = useTranslations('invitation');
    const token = useSearchParams().get('token') ?? '';
    const router = useRouter();
    const chemin = usePathname();
    const { user, isAuthenticated, loading } = useAuth();
    const [apercu, setApercu] = useState<ApercuInvitation | null>(null);
    const [erreur, setErreur] = useState<string | null>(token ? null : t('invalid'));
    const [envoi, setEnvoi] = useState(false);
    const [acceptee, setAcceptee] = useState(false);

    // Après la connexion ou l'inscription, on revient ici avec le même jeton
    const retour = encodeURIComponent(`${chemin}?token=${encodeURIComponent(token)}`);

    useEffect(() => {
        if (!token) return;
        let actif = true;
        InvitationsService.apercu(token)
            .then(r => { if (actif) setApercu(r.data ?? null); })
            .catch((e: Erreur) => { if (actif) setErreur(e.status === 404 ? t('invalid') : t('loadError')); });
        return () => { actif = false; };
    }, [token, t]);

    const accepter = useCallback(async () => {
        setEnvoi(true);
        try {
            await InvitationsService.accepter(token);
            setAcceptee(true);
        } catch (e) {
            setErreur((e as Erreur).body?.message ?? t('acceptError'));
        } finally {
            setEnvoi(false);
        }
    }, [token, t]);

    const carte = 'max-w-lg mx-4 sm:mx-auto my-10 sm:my-16 p-6 sm:p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 text-center';

    if (erreur) {
        return (
            <div className={carte}>
                <MailX className="h-12 w-12 text-red-500 mx-auto mb-4" />
                <p className="text-gray-700 dark:text-gray-300 mb-6">{erreur}</p>
                <Link href="/" className="text-purple-600 hover:text-purple-700 font-semibold">{t('home')}</Link>
            </div>
        );
    }

    if (!apercu || loading) {
        return (
            <div className={carte}>
                <Loader2 className="h-8 w-8 animate-spin text-purple-600 mx-auto" />
            </div>
        );
    }

    if (acceptee) {
        return (
            <div className={carte}>
                <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto mb-4" />
                <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t('acceptedTitle')}</h1>
                <p className="text-gray-600 dark:text-gray-300 mb-6">{t('acceptedText', { course: apercu.cours })}</p>
                <button type="button" onClick={() => router.push(`/editor?courseId=${apercu.coursId}`)}
                        className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2.5 rounded-lg font-semibold">
                    {t('openEditor')}
                </button>
            </div>
        );
    }

    return (
        <div className={carte}>
            <PenSquare className="h-12 w-12 text-purple-600 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t('title')}</h1>
            <p className="text-gray-600 dark:text-gray-300 mb-2">
                {t('text', { inviter: apercu.invitePar, course: apercu.cours })}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{t('address', { email: apercu.email })}</p>

            {apercu.statut !== 'PENDING' ? (
                <p className="text-amber-700 dark:text-amber-400 font-medium">
                    {apercu.statut === 'EXPIRED' ? t('expired') : t('alreadyUsed')}
                </p>
            ) : isAuthenticated ? (
                <div className="space-y-3">
                    <button type="button" onClick={accepter} disabled={envoi}
                            className="w-full sm:w-auto bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white px-6 py-2.5 rounded-lg font-semibold">
                        {envoi ? t('accepting') : t('accept')}
                    </button>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{t('connectedAs', { email: user?.email ?? '' })}</p>
                </div>
            ) : (
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Link href={`/login?callbackUrl=${retour}`}
                          className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2.5 rounded-lg font-semibold">
                        {t('login')}
                    </Link>
                    <Link href={`/register?callbackUrl=${retour}`}
                          className="border border-purple-600 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 px-6 py-2.5 rounded-lg font-semibold">
                        {t('register')}
                    </Link>
                </div>
            )}
        </div>
    );
}

export default function ValidateInvitationPage() {
    return (
        <Suspense fallback={null}>
            <Invitation />
        </Suspense>
    );
}
