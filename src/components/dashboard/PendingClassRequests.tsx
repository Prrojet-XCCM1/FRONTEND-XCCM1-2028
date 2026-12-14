'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, School, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useNotifications } from '@/contexts/NotificationsContext';
import type { ClassEnrollmentDTO } from '@/lib/models/ClassEnrollmentDTO';
import { InscriptionsAuxClassesService } from '@/lib/services/InscriptionsAuxClassesService';
import { getApiErrorMessage } from '@/utils/apiError';

/** Étudiants qui demandent à rejoindre une classe de l'enseignant. Rien s'il n'y en a pas. */
export default function PendingClassRequests() {
    const t = useTranslations('teacherDashboard.pendingEnrollments');
    const { latest } = useNotifications();
    const [demandes, setDemandes] = useState<ClassEnrollmentDTO[]>([]);
    const [envoi, setEnvoi] = useState<number | null>(null);

    const charger = useCallback(() => {
        InscriptionsAuxClassesService.getPendingEnrollments1().then(r => setDemandes(r.data ?? []))
            .catch(error => toast.error(getApiErrorMessage(error, t('operationError'))));
    }, [t]);

    useEffect(charger, [charger, latest]);

    const traiter = async (id: number, statut: 'APPROVED' | 'REJECTED') => {
        setEnvoi(id);
        try {
            await InscriptionsAuxClassesService.validateEnrollment1(id, statut);
            setDemandes(prev => prev.filter(d => d.id !== id));
            toast.success(t(statut === 'APPROVED' ? 'acceptedSuccess' : 'rejectedSuccess'));
        } catch (error) {
            toast.error(getApiErrorMessage(error, t('operationError')));
        } finally {
            setEnvoi(null);
        }
    };

    if (demandes.length === 0) return null;

    const bouton = 'flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2 rounded-xl font-bold disabled:opacity-50';

    return (
        <section id="class-requests" className="mb-8 space-y-4">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white px-2">{t('classRequestsTitle', { count: demandes.length })}</h2>
            {demandes.map(d => (
                <div key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
                    <div>
                        <h3 className="font-bold text-gray-900 dark:text-white text-lg">{d.studentName}</h3>
                        <p className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400"><School size={14} /> {d.className}</p>
                    </div>
                    <div className="flex gap-3">
                        <button type="button" disabled={envoi === d.id} onClick={() => traiter(d.id!, 'APPROVED')} className={`${bouton} bg-green-600 text-white hover:bg-green-700`}>
                            <Check size={18} /> {t('accept')}
                        </button>
                        <button type="button" disabled={envoi === d.id} onClick={() => traiter(d.id!, 'REJECTED')} className={`${bouton} text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30 hover:bg-red-50 dark:hover:bg-red-900/20`}>
                            <X size={18} /> {t('reject')}
                        </button>
                    </div>
                </div>
            ))}
        </section>
    );
}
