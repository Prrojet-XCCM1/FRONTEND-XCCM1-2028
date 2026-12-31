import type { StudentResponse } from '@/lib/models/StudentResponse';
import { ApiError } from '@/lib/core/ApiError';

/** Minuscules et sans accents : « Génie » et « genie » se retrouvent. */
export function normalizeText(value?: string | null): string {
    return (value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

export function getStudentName(student: StudentResponse, fallback: string): string {
    return `${student.firstName ?? ''} ${student.lastName ?? ''}`.trim() || student.email || fallback;
}

export function getStudentInitials(student: StudentResponse): string {
    const initials = `${student.firstName?.trim()[0] ?? ''}${student.lastName?.trim()[0] ?? ''}`;
    return (initials || student.email?.[0] || '?').toUpperCase();
}

export interface StudentFilters {
    query: string;
    city: string;
    university: string;
    specialization: string;
}

/** Tous les mots de la recherche doivent être trouvés, dans n'importe quel ordre. */
export function filterStudents(students: StudentResponse[], filters: StudentFilters): StudentResponse[] {
    const words = normalizeText(filters.query).split(/\s+/).filter(Boolean);
    const matches = (value: string | undefined, filter: string) =>
        !filter || normalizeText(value) === normalizeText(filter);

    return students.filter((student) => {
        const text = normalizeText(
            [student.firstName, student.lastName, student.email, student.university, student.specialization, student.city].join(' ')
        );
        return (
            words.every((word) => text.includes(word)) &&
            matches(student.city, filters.city) &&
            matches(student.university, filters.university) &&
            matches(student.specialization, filters.specialization)
        );
    });
}

/** Valeurs distinctes d'un champ, sans doublon de casse ou d'accent, triées. */
export function getFilterOptions(
    students: StudentResponse[],
    field: 'city' | 'university' | 'specialization'
): string[] {
    const options = new Map<string, string>();
    students.forEach((student) => {
        const value = student[field]?.trim();
        if (value && !options.has(normalizeText(value))) options.set(normalizeText(value), value);
    });
    return Array.from(options.values()).sort((a, b) => a.localeCompare(b));
}

/** Message renvoyé par le backend, sinon le texte de repli. */
export function getApiMessage(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        const body: unknown = error.body;
        if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string' && body.message) {
            return body.message;
        }
    }
    return fallback;
}
