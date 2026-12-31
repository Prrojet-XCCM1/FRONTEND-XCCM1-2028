'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useMemo, useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { Menu } from 'lucide-react';

interface Props {
    children: React.ReactNode;
    role: 'student' | 'professor';
}

function SidebarLayoutInner({ children, role }: Props) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { user } = useAuth();
    const t = useTranslations('sidebar');
    const [isMounted, setIsMounted] = useState(false);
    const [menuOuvert, setMenuOuvert] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    const userData = useMemo(() => {
        if (!isMounted) return null;

        if (user) {
            return user as {
                firstName?: string;
                lastName?: string;
                specialization?: string;
                level?: string;
                grade?: string;
            };
        }

        if (typeof window === 'undefined') {
            return null;
        }

        const stored = localStorage.getItem('currentUser');
        return stored ? JSON.parse(stored) as {
            firstName?: string;
            lastName?: string;
            specialization?: string;
            level?: string;
            grade?: string;
        } : null;
        // isMounted doit être en dépendance : sinon, quand il passe à true après
        // le montage sans que `user` change de référence, le memo n'est pas recalculé
        // et userData reste null → carte utilisateur bloquée sur « Chargement… ».
    }, [user, isMounted]);

    const getActiveTab = () => {
        if (!pathname) return 'accueil';
        if (pathname.includes('/forum/')) return 'classes';
        if (role === 'student') {
            if (pathname.includes('/profil')) return 'profil';
            if (pathname.includes('/cours')) return 'cours';
            if (pathname.includes('/echeances')) return 'echeances';
            if (pathname.includes('/classes')) return 'classes';
            if (pathname.includes('/notifications')) return 'notifications';
            return 'accueil';
        } else {
            const tab = searchParams?.get('tab');
            if (tab) return tab;
            if (pathname.includes('/inscriptions')) return 'inscriptions';
            if (pathname.includes('/etudiants')) return 'etudiants';
            if (pathname.includes('/exercises')) return 'exercices';
            if (pathname.includes('/classes')) return 'classes';
            if (pathname.includes('/compositions')) return 'compositions';
            return 'accueil';
        }
    };

    const displayName = userData ? `${userData.firstName || ''} ${userData.lastName || ''}`.trim() : t('loading');
    const userLevel = userData
        ? (userData.specialization || userData.level || userData.grade || (role === 'student' ? t('roles.student') : t('roles.teacher')))
        : '...';

    return (
        <div className="flex min-h-screen bg-gradient-to-b from-purple-50 to-white dark:from-gray-900 dark:to-gray-800 pt-16">
            <Sidebar
                userRole={role}
                userName={displayName}
                userLevel={userLevel}
                activeTab={getActiveTab()}
                ouvert={menuOuvert}
                onFermer={() => setMenuOuvert(false)}
            />
            <main className="flex-1 min-w-0 p-4 md:p-8 overflow-y-auto">
                {/* Petit écran : la barre latérale est cachée, ce bouton l'ouvre */}
                <button type="button" onClick={() => setMenuOuvert(true)}
                        className="lg:hidden mb-4 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-gray-800 border border-purple-200 dark:border-gray-700 text-sm font-semibold text-purple-700 dark:text-purple-300 shadow-sm">
                    <Menu size={18} /> {t('menu')}
                </button>
                {children}
            </main>
        </div>
    );
}

export default function DashboardSidebarLayout(props: Props) {
    return (
        <Suspense fallback={<div>Chargement...</div>}>
            <SidebarLayoutInner {...props} />
        </Suspense>
    );
}
