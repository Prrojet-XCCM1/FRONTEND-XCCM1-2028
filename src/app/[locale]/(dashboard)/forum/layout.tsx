'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebarLayout from '@/components/dashboard/DashboardSidebarLayout';
import { useAuth } from '@/contexts/AuthContext';

/** Les mêmes pages pour l'enseignant et les étudiants : un lien vers un sujet marche pour toute la classe. */
export default function ForumLayout({ children }: { children: React.ReactNode }) {
    const { user, loading, isAuthenticated } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && !isAuthenticated) {
            router.push('/login');
        }
    }, [loading, isAuthenticated, router]);

    if (loading || !user) return null;

    return (
        <DashboardSidebarLayout role={user.role === 'student' ? 'student' : 'professor'}>
            {children}
        </DashboardSidebarLayout>
    );
}
