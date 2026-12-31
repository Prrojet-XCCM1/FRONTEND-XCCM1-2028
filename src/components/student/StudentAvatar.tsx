'use client';

import { useState } from 'react';
import Image from 'next/image';
import type { StudentResponse } from '@/lib/models/StudentResponse';
import { getStudentInitials } from '@/utils/studentHelpers';

interface Props {
    student: StudentResponse;
    size: number;
    className?: string;
}

/** Photo de l'étudiant, ou ses initiales si elle est absente ou ne charge pas. */
export default function StudentAvatar({ student, size, className = '' }: Props) {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const base = `flex-shrink-0 rounded-2xl ${className}`;

    if (student.photoUrl && student.photoUrl !== failedUrl) {
        return (
            <Image
                src={student.photoUrl}
                alt=""
                width={size}
                height={size}
                style={{ width: size, height: size }}
                className={`${base} object-cover`}
                onError={() => setFailedUrl(student.photoUrl ?? null)}
            />
        );
    }

    return (
        <span
            aria-hidden="true"
            style={{ width: size, height: size, fontSize: size * 0.36 }}
            className={`${base} flex items-center justify-center bg-purple-100 dark:bg-purple-900/40 font-bold text-purple-700 dark:text-purple-300`}
        >
            {getStudentInitials(student)}
        </span>
    );
}
