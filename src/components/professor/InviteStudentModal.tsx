'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen, Loader2, Send, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { CourseControllerService } from '@/lib/services/CourseControllerService';
import { EnrollmentControllerService } from '@/lib/services/EnrollmentControllerService';
import type { CourseResponse } from '@/lib/models/CourseResponse';
import type { StudentResponse } from '@/lib/models/StudentResponse';
import { getApiMessage, getStudentName } from '@/utils/studentHelpers';

interface Props {
    student: StudentResponse;
    onClose: () => void;
}

/** À monter seulement quand la fenêtre est ouverte : son état repart alors de zéro. */
export default function InviteStudentModal({ student, onClose }: Props) {
    const t = useTranslations('teacherDashboard.students');
    const { user } = useAuth();
    const teacherId = user?.id;
    const [courses, setCourses] = useState<CourseResponse[] | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [isSending, setIsSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const dialogRef = useRef<HTMLDivElement>(null);
    const name = getStudentName(student, t('unnamed'));

    useEffect(() => {
        if (!teacherId) return;
        let ignore = false;
        CourseControllerService.getAuthorCourses(teacherId)
            .then((response) => {
                if (ignore) return;
                // Un brouillon n'est pas encore lisible par un étudiant.
                setCourses((response.data ?? []).filter((course) => course.id !== undefined && course.status === 'PUBLISHED'));
            })
            .catch(() => {
                if (!ignore) setLoadFailed(true);
            });
        return () => {
            ignore = true;
        };
    }, [teacherId]);

    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        dialogRef.current?.focus();
        return () => previous?.focus();
    }, []);

    const handleKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape' && !isSending) onClose();
        if (event.key !== 'Tab') return;
        const items = dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)');
        if (!items?.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    };

    const handleSend = async () => {
        if (selectedId === null || !student.email || isSending) return;
        setIsSending(true);
        setError(null);
        try {
            const response = await EnrollmentControllerService.inviteUser({ email: student.email, courseId: selectedId });
            if (response.success === false) {
                setError(response.message || t('invite.error'));
                return;
            }
            toast.success(t('invite.success', { name }));
            onClose();
        } catch (err) {
            setError(getApiMessage(err, t('invite.error')));
        } finally {
            setIsSending(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !isSending) onClose();
            }}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="invite-student-title"
                tabIndex={-1}
                onKeyDown={handleKeyDown}
                className="flex max-h-[85vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl outline-none dark:bg-gray-800 sm:max-w-lg sm:rounded-2xl"
            >
                <div className="flex items-start justify-between gap-4 border-b border-purple-100 p-5 dark:border-gray-700">
                    <div className="min-w-0">
                        <h2 id="invite-student-title" className="break-words text-lg font-bold text-gray-900 dark:text-white">
                            {t('invite.title', { name })}
                        </h2>
                        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{t('invite.subtitle')}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSending}
                        aria-label={t('invite.close')}
                        className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-gray-700"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5">
                    {loadFailed ? (
                        <p role="alert" className="py-6 text-center text-sm text-red-600 dark:text-red-400">{t('invite.loadError')}</p>
                    ) : courses === null ? (
                        <p className="flex items-center justify-center gap-2 py-8 text-sm text-gray-600 dark:text-gray-400">
                            <Loader2 className="h-5 w-5 animate-spin text-purple-600" />
                            {t('invite.loading')}
                        </p>
                    ) : courses.length === 0 ? (
                        <div className="py-6 text-center">
                            <BookOpen className="mx-auto mb-3 h-10 w-10 text-purple-300 dark:text-purple-700" />
                            <p className="text-sm text-gray-600 dark:text-gray-400">{t('invite.noCourses')}</p>
                        </div>
                    ) : (
                        <fieldset disabled={isSending} className="space-y-2">
                            <legend className="sr-only">{t('invite.subtitle')}</legend>
                            {courses.map((course) => (
                                <label
                                    key={course.id}
                                    className="flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 p-3 hover:border-purple-300 has-[:checked]:border-purple-600 has-[:checked]:bg-purple-50 dark:border-gray-700 dark:has-[:checked]:bg-purple-900/20"
                                >
                                    <input
                                        type="radio"
                                        name="invite-course"
                                        checked={selectedId === course.id}
                                        onChange={() => {
                                            setSelectedId(course.id ?? null);
                                            setError(null);
                                        }}
                                        className="h-4 w-4 accent-purple-600"
                                    />
                                    <span className="min-w-0">
                                        <span className="block break-words text-sm font-semibold text-gray-900 dark:text-white">
                                            {course.title || t('invite.untitled')}
                                        </span>
                                        {course.category && (
                                            <span className="text-xs text-gray-500 dark:text-gray-400">{course.category}</span>
                                        )}
                                    </span>
                                </label>
                            ))}
                        </fieldset>
                    )}
                </div>

                <div className="border-t border-purple-100 p-5 dark:border-gray-700">
                    {error && <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSending}
                            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
                        >
                            {t('invite.cancel')}
                        </button>
                        <button
                            type="button"
                            onClick={handleSend}
                            disabled={selectedId === null || isSending}
                            className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                            {isSending ? t('invite.sending') : t('invite.send')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
