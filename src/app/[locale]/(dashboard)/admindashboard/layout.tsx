'use client';
import { ReactNode, useState } from 'react';
import { Menu } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import AdminSidebar from '@/components/AdminSidebar';

export default function AdminDashboardLayout({ children }: { children: ReactNode }) {
    const t = useTranslations('adminSidebar');
    const pathname = usePathname();
    const [menuOuvert, setMenuOuvert] = useState(false);

    // La page de connexion n'a pas de menu : on n'est pas encore connecté
    if (pathname === '/admindashboard/login') {
        return <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-8">{children}</div>;
    }

    return (
        <div className="flex bg-slate-50 dark:bg-slate-950 min-h-screen">
            <AdminSidebar ouvert={menuOuvert} onFermer={() => setMenuOuvert(false)} />
            <main className="flex-1 min-w-0 lg:ml-64 p-4 sm:p-8 transition-all duration-300">
                <button type="button" onClick={() => setMenuOuvert(true)}
                        className="lg:hidden mb-4 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-purple-700 dark:text-purple-300 shadow-sm">
                    <Menu size={18} /> {t('menu')}
                </button>
                <div className="max-w-7xl mx-auto">
                    {children}
                </div>
            </main>
        </div>
    );
}
