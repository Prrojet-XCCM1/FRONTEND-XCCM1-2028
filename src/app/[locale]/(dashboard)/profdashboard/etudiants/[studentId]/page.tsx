'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeft, Building2, CalendarDays, GraduationCap, Loader2, Mail, MapPin, UserPlus } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { ApiError } from '@/lib/core/ApiError';
import { GestionDesUtilisateursService } from '@/lib/services/GestionDesUtilisateursService';
import type { StudentResponse } from '@/lib/models/StudentResponse';
import StudentAvatar from '@/components/student/StudentAvatar';
import InviteStudentModal from '@/components/professor/InviteStudentModal';
import { getStudentName } from '@/utils/studentHelpers';

export default function StudentProfileForTeacherPage() {
    const t = useTranslations('teacherDashboard.students');
    const locale = useLocale();
    const router = useRouter();
    const { studentId } = useParams<{ studentId: string }>();
    const { user, loading: authLoading, isAuthenticated } = useAuth();
    const isTeacher = user?.role === 'teacher';
    const [student, setStudent] = useState<StudentResponse | null>(null);
    const [error, setError] = useState<'notFound' | 'loadError' | null>(null);
    const [isInviting, setIsInviting] = useState(false);

    useEffect(() => {
        if (authLoading) return;
        if (!isAuthenticated) router.replace('/login');
        else if (!isTeacher) router.replace('/etudashboard');
    }, [authLoading, isAuthenticated, isTeacher, router]);

    useEffect(() => {
        if (authLoading || !isTeacher) return;
        let ignore = false;
        GestionDesUtilisateursService.getStudentById1(studentId)
            .then((response) => {
                if (ignore) return;
                if (response.data) setStudent(response.data);
                else setError('notFound');
            })
            .catch((err) => {
                if (!ignore) setError(err instanceof ApiError && err.status === 404 ? 'notFound' : 'loadError');
            });
        return () => {
            ignore = true;
        };
    }, [authLoading, isTeacher, studentId]);

    if (authLoading || !isTeacher) return null;

    const name = student ? getStudentName(student, t('unnamed')) : '';
    const registered = student?.registrationDate ? new Date(student.registrationDate) : null;
    const details = student
        ? [
            { key: 'specialization', icon: GraduationCap, value: student.specialization },
            { key: 'university', icon: Building2, value: student.university },
            { key: 'city', icon: MapPin, value: student.city },
            { key: 'email', icon: Mail, value: student.email },
            {
                key: 'registrationDate',
                icon: CalendarDays,
                value:
                    registered && !Number.isNaN(registered.getTime())
                        ? registered.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
                        : undefined,
            },
        ]
        : [];

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <Link
                href="/profdashboard?tab=etudiants"
                className="inline-flex items-center gap-2 font-medium text-purple-600 hover:underline dark:text-purple-400"
            >
                <ArrowLeft className="h-4 w-4" />
                {t('back')}
            </Link>

            {error ? (
                <p role="alert" className="rounded-xl border border-purple-100 bg-white p-12 text-center text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                    {t(error)}
                </p>
            ) : !student ? (
                <p className="flex items-center justify-center gap-2 py-16 text-gray-600 dark:text-gray-400">
                    <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
                    {t('loadingProfile')}
                </p>
            ) : (
                <article className="rounded-2xl border border-purple-100 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
                    <header className="flex flex-col gap-5 border-b border-purple-100 p-6 dark:border-gray-700 sm:flex-row sm:items-center">
                        <StudentAvatar key={student.id} student={student} size={96} />
                        <div className="min-w-0 flex-1">
                            <h1 className="break-words text-2xl font-bold text-gray-900 dark:text-white">{name}</h1>
                            <p className="mt-1 text-gray-600 dark:text-gray-400">{t('role')}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsInviting(true)}
                            disabled={!student.email || student.active === false}
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-purple-600 px-5 py-3 font-semibold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <UserPlus className="h-5 w-5" />
                            {t('inviteLong')}
                        </button>
                    </header>
                    <dl className="grid gap-6 p-6 sm:grid-cols-2">
                        {details.map(({ key, icon: Icon, value }) => (
                            <div key={key} className="flex items-start gap-3">
                                <Icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-purple-500" />
                                <div className="min-w-0">
                                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t(`fields.${key}`)}</dt>
                                    <dd className="break-words font-semibold text-gray-900 dark:text-white">{value || t('notProvided')}</dd>
                                </div>
                            </div>
                        ))}
                    </dl>
                </article>
            )}

            {isInviting && student && <InviteStudentModal student={student} onClose={() => setIsInviting(false)} />}
        </div>
    );
}
