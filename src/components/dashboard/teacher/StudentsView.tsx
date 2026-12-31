'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Building2, GraduationCap, Loader2, MapPin, RefreshCw, Search, UserPlus, Users } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { GestionDesUtilisateursService } from '@/lib/services/GestionDesUtilisateursService';
import type { StudentResponse } from '@/lib/models/StudentResponse';
import StudentAvatar from '@/components/student/StudentAvatar';
import InviteStudentModal from '@/components/professor/InviteStudentModal';
import { filterStudents, getFilterOptions, getStudentName, type StudentFilters } from '@/utils/studentHelpers';

const PAGE_SIZE = 12;
const NO_FILTERS: StudentFilters = { query: '', city: '', university: '', specialization: '' };
const SELECTS = ['university', 'specialization', 'city'] as const;

export default function StudentsView() {
    const t = useTranslations('teacherDashboard.students');
    const [students, setStudents] = useState<StudentResponse[]>([]);
    const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    const [filters, setFilters] = useState<StudentFilters>(NO_FILTERS);
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
    const [invited, setInvited] = useState<StudentResponse | null>(null);

    const fetchStudents = useCallback(
        () =>
            GestionDesUtilisateursService.getAllStudents1()
                .then((response) => {
                    setStudents((response.data ?? []).filter((student) => student.id && student.active !== false));
                    setStatus('ready');
                })
                .catch(() => setStatus('error')),
        []
    );

    useEffect(() => {
        fetchStudents();
    }, [fetchStudents]);

    const options = useMemo(
        () => ({
            city: getFilterOptions(students, 'city'),
            university: getFilterOptions(students, 'university'),
            specialization: getFilterOptions(students, 'specialization'),
        }),
        [students]
    );
    const results = useMemo(() => filterStudents(students, filters), [students, filters]);
    const hasFilters = Object.values(filters).some(Boolean);

    const updateFilter = (field: keyof StudentFilters, value: string) => {
        setFilters((previous) => ({ ...previous, [field]: value }));
        setVisibleCount(PAGE_SIZE);
    };

    const fieldClass =
        'w-full rounded-lg border border-purple-200 bg-white py-2.5 text-sm text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/30 dark:border-gray-600 dark:bg-gray-900 dark:text-white';

    return (
        <div className="mx-auto max-w-6xl space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('title')}</h1>
                <p className="mt-1 text-gray-600 dark:text-gray-400">{t('subtitle')}</p>
            </div>

            <div className="grid gap-3 rounded-xl border border-purple-100 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:grid-cols-3">
                <div className="relative sm:col-span-3">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <input
                        type="search"
                        value={filters.query}
                        onChange={(event) => updateFilter('query', event.target.value)}
                        placeholder={t('searchPlaceholder')}
                        aria-label={t('searchPlaceholder')}
                        className={`${fieldClass} pl-10 pr-3`}
                    />
                </div>
                {SELECTS.map((field) => (
                    <select
                        key={field}
                        value={filters[field]}
                        onChange={(event) => updateFilter(field, event.target.value)}
                        aria-label={t(`fields.${field}`)}
                        className={`${fieldClass} px-3`}
                    >
                        <option value="">{t(`filters.${field}`)}</option>
                        {options[field].map((option) => (
                            <option key={option} value={option}>{option}</option>
                        ))}
                    </select>
                ))}
            </div>

            {status === 'loading' && (
                <p className="flex items-center justify-center gap-2 py-16 text-gray-600 dark:text-gray-400">
                    <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
                    {t('loading')}
                </p>
            )}

            {status === 'error' && (
                <div role="alert" className="rounded-xl border border-red-200 bg-white p-8 text-center dark:border-red-900/50 dark:bg-gray-800">
                    <p className="text-gray-700 dark:text-gray-300">{t('loadError')}</p>
                    <button
                        type="button"
                        onClick={() => {
                            setStatus('loading');
                            fetchStudents();
                        }}
                        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-700"
                    >
                        <RefreshCw className="h-4 w-4" />
                        {t('retry')}
                    </button>
                </div>
            )}

            {status === 'ready' && (
                <>
                    <div className="flex items-center justify-between gap-3 text-sm">
                        <p aria-live="polite" className="text-gray-600 dark:text-gray-400">{t('count', { count: results.length })}</p>
                        {hasFilters && (
                            <button
                                type="button"
                                onClick={() => {
                                    setFilters(NO_FILTERS);
                                    setVisibleCount(PAGE_SIZE);
                                }}
                                className="font-semibold text-purple-600 hover:underline dark:text-purple-400"
                            >
                                {t('reset')}
                            </button>
                        )}
                    </div>

                    {results.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-purple-200 bg-white p-12 text-center dark:border-gray-700 dark:bg-gray-800">
                            <Users className="mx-auto mb-3 h-10 w-10 text-purple-300 dark:text-purple-700" />
                            <p className="text-gray-600 dark:text-gray-400">{hasFilters ? t('noResults') : t('empty')}</p>
                        </div>
                    ) : (
                        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {results.slice(0, visibleCount).map((student) => {
                                const name = getStudentName(student, t('unnamed'));
                                const details = [
                                    { icon: GraduationCap, value: student.specialization },
                                    { icon: Building2, value: student.university },
                                    { icon: MapPin, value: student.city },
                                ].filter((detail) => detail.value);
                                return (
                                    <li
                                        key={student.id}
                                        className="flex flex-col rounded-xl border border-purple-100 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800"
                                    >
                                        <div className="flex items-start gap-4">
                                            <StudentAvatar student={student} size={56} />
                                            <div className="min-w-0 flex-1">
                                                <h2 className="break-words font-bold text-gray-900 dark:text-white">{name}</h2>
                                                <ul className="mt-2 space-y-1 text-sm text-gray-600 dark:text-gray-400">
                                                    {details.map(({ icon: Icon, value }, index) => (
                                                        <li key={index} className="flex items-start gap-2">
                                                            <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-purple-500" />
                                                            <span className="min-w-0 break-words">{value}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>
                                        <div className="mt-auto flex gap-2 pt-5">
                                            <Link
                                                href={`/profdashboard/etudiants/${student.id}`}
                                                aria-label={t('viewProfileOf', { name })}
                                                className="flex-1 rounded-lg border border-purple-200 px-3 py-2.5 text-center text-sm font-semibold text-purple-700 hover:bg-purple-50 dark:border-gray-600 dark:text-purple-300 dark:hover:bg-gray-700"
                                            >
                                                {t('viewProfile')}
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() => setInvited(student)}
                                                disabled={!student.email}
                                                aria-label={t('inviteName', { name })}
                                                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-purple-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                <UserPlus className="h-4 w-4" />
                                                {t('inviteShort')}
                                            </button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}

                    {results.length > visibleCount && (
                        <div className="text-center">
                            <button
                                type="button"
                                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                                className="rounded-lg border border-purple-200 bg-white px-5 py-2.5 text-sm font-semibold text-purple-700 hover:bg-purple-50 dark:border-gray-600 dark:bg-gray-800 dark:text-purple-300"
                            >
                                {t('showMore')}
                            </button>
                        </div>
                    )}
                </>
            )}

            {invited && <InviteStudentModal student={invited} onClose={() => setInvited(null)} />}
        </div>
    );
}
