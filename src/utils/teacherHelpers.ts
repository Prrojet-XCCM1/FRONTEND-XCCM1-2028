import type { TeacherResponse } from '@/lib/models/TeacherResponse';

/** Les champs d'un enseignant dont se servent l'annuaire, le profil et l'avatar. */
export type TeacherSummary = Pick<
    TeacherResponse,
    'id' | 'firstName' | 'lastName' | 'photoUrl' | 'city' | 'university' | 'grade' | 'certification' | 'subjects' | 'active' | 'verified'
>;

/** Met un texte en minuscules sans accents, pour comparer « Électronique » et « electronique ». */
export function normalizeText(value: string | undefined | null): string {
    return (value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

export function getTeacherFullName(teacher: TeacherSummary): string {
    return `${teacher.firstName ?? ''} ${teacher.lastName ?? ''}`.replace(/\s+/g, ' ').trim();
}

/** Deux lettres : initiale du prénom et du nom, ou les deux premières lettres d'un seul mot. */
export function getTeacherInitials(teacher: TeacherSummary): string {
    const first = (teacher.firstName ?? '').trim();
    const last = (teacher.lastName ?? '').trim();
    if (first && last) return (first[0] + last[0]).toUpperCase();
    const single = first || last;
    return single ? single.slice(0, 2).toUpperCase() : '?';
}

/**
 * Vrai si chaque mot de la recherche se trouve dans le nom, le grade, l'université, la ville, la certification
 * ou une matière de l'enseignant. « info yaounde » trouve un enseignant d'informatique à Yaoundé.
 */
export function teacherMatchesQuery(teacher: TeacherSummary, query: string): boolean {
    const words = normalizeText(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return true;
    const haystack = normalizeText(
        [
            teacher.firstName,
            teacher.lastName,
            teacher.grade,
            teacher.university,
            teacher.city,
            teacher.certification,
            ...(teacher.subjects ?? []),
        ].join(' '),
    );
    return words.every((word) => haystack.includes(word));
}

export interface TeacherFilters {
    query: string;
    city: string;
    university: string;
    subject: string;
}

export const EMPTY_TEACHER_FILTERS: TeacherFilters = { query: '', city: '', university: '', subject: '' };

const sameValue = (a: string | undefined, b: string) => normalizeText(a) === normalizeText(b);

/** Applique la recherche libre et les trois filtres ; un filtre vide ne retient rien. */
export function filterTeachers<T extends TeacherSummary>(teachers: T[], filters: TeacherFilters): T[] {
    return teachers.filter(
        (teacher) =>
            teacherMatchesQuery(teacher, filters.query) &&
            (!filters.city || sameValue(teacher.city, filters.city)) &&
            (!filters.university || sameValue(teacher.university, filters.university)) &&
            (!filters.subject || (teacher.subjects ?? []).some((s) => sameValue(s, filters.subject))),
    );
}

const startsWithCapital = (value: string) => value.charAt(0) !== value.charAt(0).toLowerCase();

/**
 * Valeurs distinctes d'un champ, sans doublons de casse ni d'accents, triées pour une liste déroulante.
 * Entre « douala » et « Douala », on garde la forme qui commence par une majuscule.
 */
export function distinctValues(values: Array<string | undefined | null>): string[] {
    const byKey = new Map<string, string>();
    for (const raw of values) {
        const value = (raw ?? '').trim();
        const key = normalizeText(value);
        if (!key) continue;
        const kept = byKey.get(key);
        if (kept === undefined || (!startsWithCapital(kept) && startsWithCapital(value))) byKey.set(key, value);
    }
    return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
}

/** Les enseignants désactivés n'apparaissent pas ; tri par nom de famille puis prénom. */
export function prepareTeacherDirectory<T extends TeacherSummary>(teachers: T[]): T[] {
    return teachers
        .filter((teacher) => teacher.active !== false && teacher.id)
        .sort((a, b) => {
            const byLast = (a.lastName ?? '').localeCompare(b.lastName ?? '', 'fr', { sensitivity: 'base' });
            return byLast !== 0 ? byLast : (a.firstName ?? '').localeCompare(b.firstName ?? '', 'fr', { sensitivity: 'base' });
        });
}
