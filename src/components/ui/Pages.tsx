'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

/** « Page 2 / 5 », avec les deux flèches. Rien s'il n'y a qu'une page. */
export default function Pages({ page, total, onChange }: { page: number; total: number; onChange: (page: number) => void }) {
    const t = useTranslations('forum');
    if (total <= 1) return null;
    const bouton = 'p-2 rounded-lg border border-purple-200 dark:border-gray-600 text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:pointer-events-none';
    return (
        <div className="flex items-center justify-center gap-4 pt-4 text-sm text-gray-600 dark:text-gray-400">
            <button type="button" className={bouton} disabled={page === 0} onClick={() => onChange(page - 1)} aria-label={t('previousPage')}>
                <ChevronLeft size={18} />
            </button>
            {t('page', { page: page + 1, total })}
            <button type="button" className={bouton} disabled={page >= total - 1} onClick={() => onChange(page + 1)} aria-label={t('nextPage')}>
                <ChevronRight size={18} />
            </button>
        </div>
    );
}
