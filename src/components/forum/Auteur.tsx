'use client';

import { useTranslations } from 'next-intl';
import type { ForumAuthor } from '@/lib/services/ForumService';

export function Photo({ author }: { author?: ForumAuthor }) {
    return author?.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- l'adresse vient du compte, de n'importe quel site
        <img src={author.photoUrl} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
    ) : (
        <span className="w-10 h-10 shrink-0 rounded-full bg-purple-200 dark:bg-purple-900/50 flex items-center justify-center text-purple-700 dark:text-purple-300 font-bold">
            {author?.fullName.charAt(0).toUpperCase() || '?'}
        </span>
    );
}

export function Nom({ author }: { author?: ForumAuthor }) {
    const t = useTranslations('forum');
    return (
        <>
            <span className="font-semibold text-gray-900 dark:text-white">{author?.fullName || t('deletedAccount')}</span>
            {author && author.role !== 'student' && (
                <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                    {t(author.role)}
                </span>
            )}
        </>
    );
}
