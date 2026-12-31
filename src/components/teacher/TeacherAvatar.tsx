'use client';

import { useState } from 'react';
import Image from 'next/image';
import { getTeacherInitials, type TeacherSummary } from '@/utils/teacherHelpers';

interface Props {
    teacher: TeacherSummary;
    size: number;
    /** Arrondi : 'full' pour un cercle, sinon des coins arrondis. */
    shape?: 'full' | 'rounded';
    className?: string;
}

/** Photo de l'enseignant, ou ses initiales si elle est absente ou ne charge pas. */
export default function TeacherAvatar({ teacher, size, shape = 'rounded', className = '' }: Props) {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const base = `flex-shrink-0 ${shape === 'full' ? 'rounded-full' : 'rounded-2xl'} ${className}`;

    if (teacher.photoUrl && teacher.photoUrl !== failedUrl) {
        return (
            <Image
                src={teacher.photoUrl}
                alt=""
                width={size}
                height={size}
                style={{ width: size, height: size }}
                className={`${base} object-cover`}
                onError={() => setFailedUrl(teacher.photoUrl ?? null)}
            />
        );
    }

    return (
        <span
            aria-hidden="true"
            style={{ width: size, height: size, fontSize: size * 0.36 }}
            className={`${base} flex items-center justify-center bg-purple-100 dark:bg-purple-900/40 font-bold text-purple-700 dark:text-purple-300`}
        >
            {getTeacherInitials(teacher)}
        </span>
    );
}
