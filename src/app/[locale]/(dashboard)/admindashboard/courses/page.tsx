'use client';
import { useState, useEffect } from 'react';
import { FaTrash, FaSearch, FaBook, FaCheckCircle, FaUserGraduate } from 'react-icons/fa';
import { AdministrationService as AdminService } from '@/lib/services/AdministrationService';
import toast, { Toaster } from 'react-hot-toast';
import { motion } from 'framer-motion';
import { useLoading } from '@/contexts/LoadingContext';
import { useTranslations } from 'next-intl';
import { getApiErrorMessage } from '@/utils/apiError';

interface StatsCardProps {
    title: string;
    value: number | string;
    icon: React.ReactNode;
    color: string;
}

const StatsCard = ({ title, value, icon, color }: StatsCardProps) => (
    <motion.div
        whileHover={{ y: -5 }}
        className="bg-white dark:bg-slate-900 p-4 rounded-xl shadow-sm border border-slate-100 dark:border-slate-800"
    >
        <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${color} text-white`}>
                {icon}
            </div>
            <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{title}</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white">{value}</p>
            </div>
        </div>
    </motion.div>
);

export default function AdminCoursesPage() {
    const t = useTranslations('adminDashboard.courses');
    interface CourseItem {
        id: number;
        title?: string;
        description?: string;
        category?: string;
        status: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED' | string;
        author?: {
            name?: string;
            designation?: string;
        };
        approvedEnrollmentsCount?: number;
    }
    interface EnrollmentItem {
        status?: string;
        course?: { id?: number };
    }
    const [courses, setCourses] = useState<CourseItem[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [stats, setStats] = useState({
        total: 0,
        active: 0,
        draft: 0,
        archived: 0,
    });
    const { startLoading, stopLoading, isLoading: globalLoading } = useLoading();

    // Plus besoin du useEffect local

    useEffect(() => {
        fetchCourses();
    }, []);

    const fetchCourses = async () => {
        startLoading();
        try {
            const [res, enrollRes] = await Promise.all([
                AdminService.getAllCourses1(),
                AdminService.getAllEnrollments()
            ]);

            const coursesData = (res.data || []) as CourseItem[];
            const enrollmentsData = (enrollRes.data || []) as EnrollmentItem[];

            // Filtrer et enrichir les cours avec le nombre d'inscriptions approuvées
            const processedCourses = coursesData
                .filter((c) => c.status === 'PUBLISHED')
                .map((course) => ({
                    ...course,
                    approvedEnrollmentsCount: enrollmentsData.filter(
                        (e) => e.course?.id === course.id && e.status === 'APPROVED'
                    ).length
                }));

            setCourses(processedCourses);

            setStats({
                total: coursesData.length,
                active: coursesData.filter((c) => c.status === 'PUBLISHED').length,
                draft: coursesData.filter((c) => c.status === 'DRAFT').length,
                archived: coursesData.filter((c) => c.status === 'ARCHIVED').length,
            });
        } catch (error) {
            console.error("Error fetching courses:", error);
            toast.error(t('toast.loadError'));
            setCourses([]);
        } finally {
            stopLoading();
        }
    };

    const handleDelete = async (courseId: number) => {
        toast((toastRef) => (
            <div className="flex flex-col gap-3">
                <p className="font-bold">{t('delete.confirm')}</p>
                <div className="flex gap-2">
                    <button
                        onClick={() => toast.dismiss(toastRef.id)}
                        className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-2 rounded-lg font-bold"
                    >
                        {t('actions.cancel')}
                    </button>
                    <button
                        onClick={async () => {
                            toast.dismiss(toastRef.id);
                            try {
                                // Appel API réel
                                await AdminService.deleteCourse1(courseId);
                                toast.success(t('toast.deleteSuccess'));
                                // Rafraîchissement complet depuis le serveur
                                fetchCourses();
                            } catch (error) {
                                console.error("Error deleting course:", error);
                                toast.error(getApiErrorMessage(error, t('toast.deleteError')));
                            }
                        }}
                        className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-bold"
                    >
                        {t('actions.delete')}
                    </button>
                </div>
            </div>
        ), { duration: Infinity });
    };

    const getStatusBadge = (status: string) => {
        const badges: Record<string, { label: string; color: string }> = {
            'PUBLISHED': { label: t('status.active'), color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
            'DRAFT': { label: t('status.draft'), color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' },
            'ARCHIVED': { label: t('status.archived'), color: 'bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400' },
        };
        const badge = badges[status] || badges['DRAFT'];
        return <span className={`px-2 py-1 rounded-full text-xs font-semibold ${badge.color}`}>{badge.label}</span>;
    };

    const filteredCourses = courses.filter(c => {
        const title = c.title || '';
        const authorName = `${c.author?.name || ''} ${c.author?.designation || ''}`;
        const category = c.category || '';

        return (title + authorName + category).toLowerCase().includes(searchTerm.toLowerCase());
    });

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold dark:text-white">{t('title')}</h1>
                    <p className="text-slate-500 dark:text-slate-400">{t('subtitle')}</p>
                </div>
                <div className="bg-purple-100 dark:bg-purple-900/30 p-3 rounded-full text-purple-600 dark:text-purple-400">
                    <FaBook size={24} />
                </div>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <StatsCard
                    title={t('stats.totalCourses')}
                    value={globalLoading && courses.length === 0 ? "..." : stats.total}
                    icon={<FaBook size={20} />}
                    color="bg-purple-600"
                />
                <StatsCard
                    title={t('stats.activeCourses')}
                    value={globalLoading && courses.length === 0 ? "..." : stats.active}
                    icon={<FaCheckCircle size={20} />}
                    color="bg-green-600"
                />
            </div>

            <div className="relative">
                <FaSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                <input
                    type="text"
                    placeholder={t('searchPlaceholder')}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 dark:bg-slate-800 dark:text-white"
                />
            </div>

            {globalLoading && courses.length === 0 ? (
                null
            ) : filteredCourses.length === 0 ? (
                <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <FaBook className="mx-auto text-slate-300 dark:text-slate-700 mb-4" size={48} />
                    <p className="text-slate-500 dark:text-slate-400">{t('empty')}</p>
                </div>
            ) : (
                <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">{t('table.title')}</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">{t('table.author')}</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">{t('table.category')}</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">{t('table.status')}</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">{t('table.enrolled')}</th>
                                    <th className="px-6 py-4 text-right text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">{t('table.actions')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                                {filteredCourses.map((course) => (
                                    <motion.tr
                                        key={course.id}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                                                    <FaBook className="text-purple-600 dark:text-purple-400" />
                                                </div>
                                                <div>
                                                    <p className="font-semibold text-slate-900 dark:text-white">{course.title || t('untitled')}</p>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400">{course.description?.substring(0, 50)}...</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="text-sm font-medium text-slate-900 dark:text-white">
                                                {course.author ? `${course.author.designation} ${course.author.name}` : t('unknownTeacher')}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="px-2 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 rounded-full text-xs font-medium">
                                                {course.category || t('uncategorized')}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            {getStatusBadge(course.status)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-1">
                                                <FaUserGraduate className="text-purple-400" size={14} />
                                                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                                    {course.approvedEnrollmentsCount || 0}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <button
                                                onClick={() => handleDelete(course.id)}
                                                className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                                                title={t('actions.delete')}
                                            >
                                                <FaTrash />
                                            </button>
                                        </td>
                                    </motion.tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
            <Toaster position="top-right" />
        </div>
    );
}
