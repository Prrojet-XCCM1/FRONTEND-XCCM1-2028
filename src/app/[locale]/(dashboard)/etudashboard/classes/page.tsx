'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { MessageCircle, School, UserPlus } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Link } from '@/i18n/navigation';
import { useNotifications } from '@/contexts/NotificationsContext';
import { ClassEnrollmentDTO } from '@/lib/models/ClassEnrollmentDTO';
import type { CourseClassResponse } from '@/lib/models/CourseClassResponse';
import { ClassesDeCoursService } from '@/lib/services/ClassesDeCoursService';
import { InscriptionsAuxClassesService } from '@/lib/services/InscriptionsAuxClassesService';
import { getApiErrorMessage } from '@/utils/apiError';

const COULEURS: Record<string, string> = {
    APPROVED: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
    PENDING: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400',
    REJECTED: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
};

/** Les classes de l'étudiant, avec leur forum, et celles qu'il peut demander à rejoindre. */
export default function StudentClasses() {
    const t = useTranslations('studentClasses');
    const { latest } = useNotifications();
    const [miennes, setMiennes] = useState<ClassEnrollmentDTO[] | null>(null);
    const [ouvertes, setOuvertes] = useState<CourseClassResponse[]>([]);
    const [envoi, setEnvoi] = useState<number | null>(null);

    const charger = useCallback(async () => {
        try {
            const [inscriptions, classes] = await Promise.all([
                InscriptionsAuxClassesService.getMyEnrollments1(), ClassesDeCoursService.getAllOpenClasses(),
            ]);
            setMiennes(inscriptions.data ?? []);
            setOuvertes((classes.data ?? []).filter(c => !c.myEnrollment));
        } catch (error) {
            toast.error(getApiErrorMessage(error, t('loadError')));
        }
    }, [t]);

    // latest : la réponse de l'enseignant vient peut-être d'arriver
    useEffect(() => { charger(); }, [charger, latest]);

    const agir = async (id: number, action: () => Promise<unknown>, message: string) => {
        setEnvoi(id);
        try {
            await action();
            toast.success(message);
            await charger();
        } catch (error) {
            toast.error(getApiErrorMessage(error, t('loadError')));
        } finally {
            setEnvoi(null);
        }
    };

    if (!miennes) return null;

    const carte = 'flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white dark:bg-gray-800 rounded-xl border border-purple-100 dark:border-gray-700';

    return (
        <div className="max-w-5xl mx-auto space-y-10">
            <div>
                <h1 className="text-3xl font-bold text-purple-700 dark:text-purple-400 mb-2">{t('title')}</h1>
                <p className="text-gray-500 dark:text-gray-400">{t('subtitle')}</p>
            </div>

            <section id="my-classes" className="space-y-3">
                {miennes.length === 0 && <p className="text-gray-500 dark:text-gray-400">{t('noClass')}</p>}
                {miennes.map(i => (
                    <div key={i.id} className={carte}>
                        <div className="flex items-center gap-3 min-w-0">
                            <School className="text-purple-600 dark:text-purple-400 shrink-0" />
                            <span className="font-semibold text-gray-900 dark:text-white break-words min-w-0">{i.className}</span>
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${COULEURS[i.status!] ?? ''}`}>{t(`status.${i.status!}`)}</span>
                        </div>
                        {i.status === ClassEnrollmentDTO.status.APPROVED && (
                            <Link href={`/forum/classes/${i.classId}`} className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-purple-600 text-white font-semibold hover:bg-purple-700">
                                <MessageCircle size={18} /> {t('forum')}
                            </Link>
                        )}
                        {i.status === ClassEnrollmentDTO.status.PENDING && (
                            <button type="button" disabled={envoi === i.classId}
                                onClick={() => agir(i.classId!, () => InscriptionsAuxClassesService.cancelPendingEnrollment1(i.id!), t('cancelled'))}
                                className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50">
                                {t('cancelRequest')}
                            </button>
                        )}
                    </div>
                ))}
            </section>

            {ouvertes.length > 0 && (
                <section id="open-classes" className="space-y-3">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t('openClasses')}</h2>
                    {ouvertes.map(c => (
                        <div key={c.id} className={carte}>
                            <div className="min-w-0">
                                <p className="font-semibold text-gray-900 dark:text-white break-words">{c.name}</p>
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                    {[c.teacher?.name, t('courses', { count: c.courses?.length ?? 0 })].filter(Boolean).join(' • ')}
                                </p>
                                {c.description && <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 break-words">{c.description}</p>}
                            </div>
                            <button type="button" disabled={envoi === c.id}
                                onClick={() => agir(c.id!, () => InscriptionsAuxClassesService.enrollInClass(c.id!), t('requested'))}
                                className="flex shrink-0 items-center justify-center gap-2 px-4 py-2 rounded-lg border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-semibold hover:bg-purple-50 dark:hover:bg-purple-900/30 disabled:opacity-50">
                                <UserPlus size={18} /> {t('join')}
                            </button>
                        </div>
                    ))}
                </section>
            )}
        </div>
    );
}
