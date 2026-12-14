'use client';

import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

export default function ErreurForum({ message, onRetry }: { message: string; onRetry: () => void }) {
    const t = useTranslations('common');
    return (
        <div className="max-w-md mx-auto mt-16 text-center p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-red-100 dark:border-red-900/30">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <p className="text-gray-700 dark:text-gray-300 mb-6">{message}</p>
            <button type="button" onClick={onRetry} className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2 rounded-lg font-semibold">
                {t('retry')}
            </button>
        </div>
    );
}
