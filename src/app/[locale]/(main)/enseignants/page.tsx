'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { BadgeCheck, Building2, GraduationCap, MapPin, RotateCcw, Search, SearchX, Users } from 'lucide-react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { GestionDesUtilisateursService } from '@/lib/services/GestionDesUtilisateursService';
import type { TeacherResponse } from '@/lib/models/TeacherResponse';
import TeacherAvatar from '@/components/teacher/TeacherAvatar';
import {
    EMPTY_TEACHER_FILTERS,
    distinctValues,
    filterTeachers,
    getTeacherFullName,
    prepareTeacherDirectory,
    type TeacherFilters,
} from '@/utils/teacherHelpers';

type LoadState = 'loading' | 'ready' | 'error' | 'login-required';

/** Paramètres d'adresse de chaque filtre, pour qu'une recherche puisse être partagée ou rechargée. */
const URL_KEYS: Record<keyof TeacherFilters, string> = {
    query: 'q',
    city: 'ville',
    university: 'universite',
    subject: 'matiere',
};

const MAX_SUBJECTS_ON_CARD = 3;

interface DirectoryResult {
    state: Exclude<LoadState, 'loading'>;
    teachers: TeacherResponse[];
}

/** Charge les enseignants ; ne lève jamais d'erreur, l'état dit ce qu'il faut afficher. */
async function fetchTeacherDirectory(): Promise<DirectoryResult> {
    try {
        const response = await GestionDesUtilisateursService.getAllTeachers1();
        if (!response?.success || !Array.isArray(response.data)) return { state: 'error', teachers: [] };
        return { state: 'ready', teachers: prepareTeacherDirectory(response.data) };
    } catch (err) {
        const status = (err as { status?: number })?.status;
        return { state: status === 401 || status === 403 ? 'login-required' : 'error', teachers: [] };
    }
}

function filtersFromParams(params: URLSearchParams | null): TeacherFilters {
    return {
        query: params?.get(URL_KEYS.query) ?? '',
        city: params?.get(URL_KEYS.city) ?? '',
        university: params?.get(URL_KEYS.university) ?? '',
        subject: params?.get(URL_KEYS.subject) ?? '',
    };
}

function TeacherDirectory() {
    const t = useTranslations('teacherDirectory');
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { loading: authLoading } = useAuth();

    const [teachers, setTeachers] = useState<TeacherResponse[]>([]);
    const [state, setState] = useState<LoadState>('loading');
    const [filters, setFilters] = useState<TeacherFilters>(() => filtersFromParams(searchParams));

    const applyResult = useCallback((result: DirectoryResult) => {
        setTeachers(result.teachers);
        setState(result.state);
    }, []);

    const retry = () => {
        setState('loading');
        fetchTeacherDirectory().then(applyResult);
    };

    // L'état ne change qu'à l'arrivée de la réponse : l'état initial est déjà « loading »
    useEffect(() => {
        if (authLoading) return;
        let cancelled = false;
        fetchTeacherDirectory().then((result) => {
            if (!cancelled) applyResult(result);
        });
        return () => {
            cancelled = true;
        };
    }, [authLoading, applyResult]);

    // L'adresse suit les filtres (q, ville, universite, matiere), avec un court délai pendant la frappe
    useEffect(() => {
        const timer = setTimeout(() => {
            const params = new URLSearchParams();
            (Object.keys(URL_KEYS) as Array<keyof TeacherFilters>).forEach((key) => {
                const value = filters[key].trim();
                if (value) params.set(URL_KEYS[key], value);
            });
            const query = params.toString();
            const current = searchParams?.toString() ?? '';
            if (query !== current) router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
        }, 300);
        return () => clearTimeout(timer);
    }, [filters, pathname, router, searchParams]);

    const options = useMemo(
        () => ({
            cities: distinctValues(teachers.map((teacher) => teacher.city)),
            universities: distinctValues(teachers.map((teacher) => teacher.university)),
            subjects: distinctValues(teachers.flatMap((teacher) => teacher.subjects ?? [])),
        }),
        [teachers],
    );

    const results = useMemo(() => filterTeachers(teachers, filters), [teachers, filters]);
    const hasFilters = Object.values(filters).some((value) => value.trim() !== '');

    const setFilter = (key: keyof TeacherFilters, value: string) => setFilters((prev) => ({ ...prev, [key]: value }));
    const resetFilters = () => setFilters(EMPTY_TEACHER_FILTERS);

    return (
        <div className="min-h-screen bg-gradient-to-b from-purple-50 to-white dark:from-gray-900 dark:to-gray-800">
            <section className="bg-purple-900 pt-28 pb-20">
                <div className="container mx-auto px-4 text-center">
                    <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">{t('title')}</h1>
                    <p className="text-lg text-white/90 max-w-2xl mx-auto">{t('subtitle')}</p>
                </div>
            </section>

            <div className="container mx-auto px-4 -mt-10 relative z-10">
                <div
                    role="search"
                    className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-5 md:p-6 border border-purple-100 dark:border-purple-900/30"
                >
                    <label htmlFor="teacher-search" className="sr-only">{t('searchLabel')}</label>
                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-purple-600 h-5 w-5" aria-hidden="true" />
                        <input
                            id="teacher-search"
                            type="search"
                            value={filters.query}
                            onChange={(e) => setFilter('query', e.target.value)}
                            placeholder={t('searchPlaceholder')}
                            autoComplete="off"
                            className="w-full pl-12 pr-4 py-3.5 border border-purple-100 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white placeholder:text-gray-500"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                        <FilterSelect
                            id="teacher-filter-subject"
                            label={t('filterSubject')}
                            allLabel={t('allSubjects')}
                            value={filters.subject}
                            options={options.subjects}
                            onChange={(value) => setFilter('subject', value)}
                        />
                        <FilterSelect
                            id="teacher-filter-university"
                            label={t('filterUniversity')}
                            allLabel={t('allUniversities')}
                            value={filters.university}
                            options={options.universities}
                            onChange={(value) => setFilter('university', value)}
                        />
                        <FilterSelect
                            id="teacher-filter-city"
                            label={t('filterCity')}
                            allLabel={t('allCities')}
                            value={filters.city}
                            options={options.cities}
                            onChange={(value) => setFilter('city', value)}
                        />
                    </div>
                </div>
            </div>

            <main className="container mx-auto px-4 py-10">
                {state === 'loading' && <SkeletonGrid label={t('loading')} />}

                {state === 'login-required' && (
                    <StatusPanel
                        icon={<Users className="w-10 h-10 text-purple-600" aria-hidden="true" />}
                        title={t('loginRequiredTitle')}
                        description={t('loginRequiredDescription')}
                        action={
                            <button
                                type="button"
                                onClick={() =>
                                    router.push(`/login?callbackUrl=${encodeURIComponent(window.location.pathname + window.location.search)}`)
                                }
                                className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2.5 rounded-lg font-semibold transition-colors"
                            >
                                {t('login')}
                            </button>
                        }
                    />
                )}

                {state === 'error' && (
                    <StatusPanel
                        icon={<SearchX className="w-10 h-10 text-red-600" aria-hidden="true" />}
                        title={t('errorTitle')}
                        description={t('errorDescription')}
                        action={
                            <button
                                type="button"
                                onClick={retry}
                                className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-6 py-2.5 rounded-lg font-semibold transition-colors"
                            >
                                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                                {t('retry')}
                            </button>
                        }
                    />
                )}

                {state === 'ready' && (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                            <p className="text-gray-700 dark:text-gray-300 font-medium" aria-live="polite">
                                {hasFilters
                                    ? t('resultsCount', { count: results.length, total: teachers.length })
                                    : t('totalCount', { count: teachers.length })}
                            </p>
                            {hasFilters && (
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="inline-flex items-center gap-2 text-sm font-semibold text-purple-700 dark:text-purple-300 hover:underline"
                                >
                                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                                    {t('resetFilters')}
                                </button>
                            )}
                        </div>

                        {teachers.length === 0 ? (
                            <StatusPanel
                                icon={<Users className="w-10 h-10 text-purple-600" aria-hidden="true" />}
                                title={t('emptyTitle')}
                                description={t('emptyDescription')}
                            />
                        ) : results.length === 0 ? (
                            <StatusPanel
                                icon={<SearchX className="w-10 h-10 text-purple-600" aria-hidden="true" />}
                                title={t('noResultsTitle')}
                                description={t('noResultsDescription')}
                                action={
                                    <button
                                        type="button"
                                        onClick={resetFilters}
                                        className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2.5 rounded-lg font-semibold transition-colors"
                                    >
                                        {t('resetFilters')}
                                    </button>
                                }
                            />
                        ) : (
                            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                {results.map((teacher) => (
                                    <li key={teacher.id}>
                                        <TeacherCard teacher={teacher} />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}

function TeacherCard({ teacher }: { teacher: TeacherResponse }) {
    const t = useTranslations('teacherDirectory');
    const name = getTeacherFullName(teacher) || t('unnamedTeacher');
    const subjects = teacher.subjects ?? [];
    const extraSubjects = subjects.length - MAX_SUBJECTS_ON_CARD;

    return (
        <Link
            href={`/teacher/${teacher.id}`}
            className="group flex h-full flex-col bg-white dark:bg-gray-800 rounded-2xl border border-purple-100 dark:border-gray-700 p-6 shadow-sm hover:shadow-lg hover:border-purple-300 dark:hover:border-purple-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 transition-all"
        >
            <div className="flex items-center gap-4">
                <TeacherAvatar teacher={teacher} size={64} />
                <div className="min-w-0">
                    <h2 className="flex items-center gap-1.5 text-lg font-bold text-gray-900 dark:text-white group-hover:text-purple-700 dark:group-hover:text-purple-300">
                        <span className="truncate">{name}</span>
                        {teacher.verified && (
                            <BadgeCheck className="w-5 h-5 flex-shrink-0 text-purple-600" aria-label={t('verified')} />
                        )}
                    </h2>
                    {teacher.grade && (
                        <p className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400">
                            <GraduationCap className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                            <span className="truncate">{teacher.grade}</span>
                        </p>
                    )}
                </div>
            </div>

            <dl className="mt-4 space-y-1.5 text-sm text-gray-700 dark:text-gray-300">
                {teacher.university && (
                    <div className="flex items-center gap-2">
                        <dt className="sr-only">{t('filterUniversity')}</dt>
                        <Building2 className="w-4 h-4 flex-shrink-0 text-purple-600" aria-hidden="true" />
                        <dd className="truncate">{teacher.university}</dd>
                    </div>
                )}
                {teacher.city && (
                    <div className="flex items-center gap-2">
                        <dt className="sr-only">{t('filterCity')}</dt>
                        <MapPin className="w-4 h-4 flex-shrink-0 text-purple-600" aria-hidden="true" />
                        <dd className="truncate">{teacher.city}</dd>
                    </div>
                )}
            </dl>

            {subjects.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-2" aria-label={t('filterSubject')}>
                    {subjects.slice(0, MAX_SUBJECTS_ON_CARD).map((subject) => (
                        <li
                            key={subject}
                            className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs font-semibold"
                        >
                            {subject}
                        </li>
                    ))}
                    {extraSubjects > 0 && (
                        <li className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs font-semibold">
                            {t('moreSubjects', { count: extraSubjects })}
                        </li>
                    )}
                </ul>
            )}

            <span className="mt-auto pt-5 text-sm font-semibold text-purple-700 dark:text-purple-300 group-hover:underline">
                {t('viewProfile')}
            </span>
        </Link>
    );
}

interface FilterSelectProps {
    id: string;
    label: string;
    allLabel: string;
    value: string;
    options: string[];
    onChange: (value: string) => void;
}

function FilterSelect({ id, label, allLabel, value, options, onChange }: FilterSelectProps) {
    return (
        <div>
            <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400 mb-1">
                {label}
            </label>
            <select
                id={id}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                disabled={options.length === 0 && !value}
                className="w-full px-3 py-2.5 border border-purple-100 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-60"
            >
                <option value="">{allLabel}</option>
                {/* Une valeur venue de l'adresse reste choisie même si elle n'existe plus */}
                {value && !options.includes(value) && <option value={value}>{value}</option>}
                {options.map((option) => (
                    <option key={option} value={option}>
                        {option}
                    </option>
                ))}
            </select>
        </div>
    );
}

function StatusPanel({ icon, title, description, action }: { icon: React.ReactNode; title: string; description: string; action?: React.ReactNode }) {
    return (
        <div className="max-w-lg mx-auto text-center bg-white dark:bg-gray-800 rounded-2xl border border-purple-100 dark:border-gray-700 p-10 shadow-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-purple-50 dark:bg-purple-900/30">{icon}</div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{title}</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-6">{description}</p>
            {action}
        </div>
    );
}

function SkeletonGrid({ label }: { label: string }) {
    return (
        <div role="status" aria-label={label}>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-hidden="true">
                {Array.from({ length: 6 }).map((_, index) => (
                    <li key={index} className="animate-pulse bg-white dark:bg-gray-800 rounded-2xl border border-purple-100 dark:border-gray-700 p-6">
                        <div className="flex items-center gap-4">
                            <div className="h-16 w-16 rounded-2xl bg-purple-100 dark:bg-gray-700" />
                            <div className="flex-1 space-y-2">
                                <div className="h-4 w-2/3 rounded bg-gray-200 dark:bg-gray-700" />
                                <div className="h-3 w-1/2 rounded bg-gray-200 dark:bg-gray-700" />
                            </div>
                        </div>
                        <div className="mt-5 space-y-2">
                            <div className="h-3 w-3/4 rounded bg-gray-200 dark:bg-gray-700" />
                            <div className="h-3 w-1/3 rounded bg-gray-200 dark:bg-gray-700" />
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default function TeachersPage() {
    return (
        <Suspense fallback={null}>
            <TeacherDirectory />
        </Suspense>
    );
}
