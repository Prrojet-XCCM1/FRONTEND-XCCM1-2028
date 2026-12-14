'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebarLayout from '@/components/dashboard/DashboardSidebarLayout';
import { useAuth } from '@/contexts/AuthContext';

export default function StudentLayout({ children }: { children: React.ReactNode }) {
    const { user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (loading) return;
        if (!user) {
            router.push('/login');
        } else if (user.role !== 'student') {
            router.push('/profdashboard');
        }
    }, [user, loading, router]);

    return (
        <DashboardSidebarLayout role="student">
            {children}
        </DashboardSidebarLayout>
    );
}
