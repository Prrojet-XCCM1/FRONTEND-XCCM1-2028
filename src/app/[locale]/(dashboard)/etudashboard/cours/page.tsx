// app/etudashboard/cours/page.tsx
'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Clock, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { EnrollmentService } from '@/utils/enrollmentService';
import { useCourses } from '@/hooks/useCourses';
import { EnrichedCourse } from '@/types/enrollment';
import toast from 'react-hot-toast';
import { useTranslations, useLocale } from 'next-intl';
import { useLoading } from '@/contexts/LoadingContext';

export default function StudentCourses() {
  const t = useTranslations('studentCourses');
  const locale = useLocale();
  const tCommon = useTranslations('common');
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { isLoading: globalLoading, startLoading, stopLoading } = useLoading();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrichedCourse[]>([]);
  const { courses: allCourses, loading: coursesLoading } = useCourses();
  const router = useRouter();

  useEffect(() => {
    if (authLoading || loading || coursesLoading) {
      startLoading();
    } else {
      stopLoading();
    }
  }, [authLoading, loading, coursesLoading, startLoading, stopLoading]);

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      router.push('/login');
      return;
    }

    if (user && user.role !== 'student') {
      router.push('/profdashboard');
      return;
    }

    const fetchMyEnrollments = async () => {
      try {
        setLoading(true);
        const enrollments = await EnrollmentService.getMyEnrollments();

        const enriched = (enrollments || []).map((enrollment) => {
          const courseDetail = allCourses.find(c => c.id === enrollment.courseId);

          if (courseDetail) {
            return {
              id: courseDetail.id,
              title: courseDetail.title,
              category: courseDetail.category || t('categoryDefault'),
              image: courseDetail.image,
              author: courseDetail.author,
              enrollment: {
                ...enrollment,
                status: enrollment.status
              }
            } as unknown as EnrichedCourse;
          }

          return {
            id: enrollment.courseId,
            title: `${t('coursePrefix')}${enrollment.courseId}`,
            category: t('categoryDefault'),
            image: '',
            author: {
              name: t('unknownAuthor'),
              image: ''
            },
            enrollment: {
              ...enrollment,
              status: enrollment.status
            }
          } as unknown as EnrichedCourse;
        }).filter(Boolean);

        setEnrolledCourses(enriched);
      } catch (err: any) {
        console.error('Erreur lors du chargement des inscriptions:', err);
        setError(t('error.loadFailed'));
      } finally {
        setLoading(false);
      }
    };

    fetchMyEnrollments();
  }, [isAuthenticated, user, authLoading, coursesLoading, allCourses, router, t]);

  const formatDate = (dateString: string): string => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return t('unknownDate');
    }
  };

  const handleUnenroll = async (enrollmentId: number) => {
    if (!window.confirm(t('unenrollConfirm'))) {
      return;
    }

    try {
      await EnrollmentService.unenroll(enrollmentId);
      toast.success(t('unenrollSuccess'));

      window.location.reload();
    } catch (error: any) {
      console.error("Erreur lors de la désinscription:", error);
      toast.error(error.message || t('unenrollError'));
    }
  };

  if (loading || authLoading || coursesLoading || globalLoading) {
    return null;
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-b from-purple-50 to-white dark:from-gray-900 dark:to-gray-800">
        <div className="text-center p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md border border-red-100 dark:border-red-900/30">
          <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">{t('error.title')}</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2 rounded-lg transition-colors font-semibold"
          >
            {tCommon('retry')}
          </button>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const displayName = `${user.firstName || ''} ${user.lastName || ''}`;
  const userLevel = user.specialization || (user as any).grade || t('studentDefault');

  return (
    <>
      <div className="flex-1 p-8">
        <h1 className="text-3xl font-bold text-purple-700 dark:text-purple-400 mb-8">{t('title')}</h1>

        {enrolledCourses.length > 0 ? (
          <div id="courses-list" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

            {enrolledCourses.map((course) => (
              <div
                key={course.id}
                className="bg-white dark:bg-gray-800 rounded-xl shadow-lg dark:shadow-gray-900/50 p-6 border border-purple-200 dark:border-purple-900/30 hover:shadow-xl transition-all duration-300"
              >
                <span className="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wide mb-4 block">
                  {course.category}
                </span>

                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white line-clamp-2">
                    {course.title}
                  </h3>
                  {course.enrollment && (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${course.enrollment.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                      course.enrollment.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-700'
                      }`}>
                      {course.enrollment.status === 'APPROVED' ? t('active') : course.enrollment.status === 'PENDING' ? t('pending') : course.enrollment.status}
                    </span>
                  )}
                </div>

                <div className="flex items-center mb-4">
                  <div className="relative w-8 h-8 mr-3">
                    <img
                      src={course.author.image ? course.author.image : '/images/prof.jpeg'}
                      alt={course.author.name}
                      className="rounded-full object-cover w-full h-full"
                    />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                      {course.author.name}
                    </p>
                    {course.author.designation && (
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {course.author.designation}
                      </p>
                    )}
                  </div>
                </div>

                {course.enrollment && (
                  <div className="mb-4">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-600 dark:text-gray-400">{t('progress')}</span>
                      <span className="font-semibold text-purple-600 dark:text-purple-400">
                        {course.enrollment.progress}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                      <div
                        className="bg-purple-600 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${course.enrollment.progress}%` }}
                      ></div>
                    </div>
                  </div>
                )}

                {course.enrollment && (
                  <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 mb-4">
                    <Clock className="h-4 w-4 mr-1" />
                    <span>{t('enrolledOn')} {formatDate(course.enrollment.enrolledAt)}</span>
                  </div>
                )}

                <div className="flex gap-2">
                  <Link href={`/courses/${course.id}`} className="flex-1">
                    <button
                      disabled={course.enrollment?.status !== 'APPROVED'}
                      className={`w-full py-2 rounded-lg font-semibold transition-colors text-sm ${course.enrollment?.status === 'APPROVED'
                        ? 'bg-purple-600 hover:bg-purple-700 text-white'
                        : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        }`}
                    >
                      {course.enrollment?.status === 'APPROVED' ? t('viewCourse') : t('pending')}
                    </button>
                  </Link>

                  {course.enrollment && (
                    <button
                      onClick={() => handleUnenroll(course.enrollment!.id)}
                      className="px-3 py-2 text-sm border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition-colors flex items-center justify-center"
                      title={t('unenrollTooltip')}
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-12 shadow-sm dark:shadow-gray-900/50 border border-purple-200 dark:border-gray-700">
            <div className="flex flex-col items-center justify-center text-center">
              <BookOpen className="h-20 w-20 text-gray-400 dark:text-gray-500 mb-6" />
              <h3 className="text-2xl font-bold text-gray-700 dark:text-gray-300 mb-4">
                {t('noCourses.title')}
              </h3>
              <p className="text-gray-600 dark:text-gray-400 max-w-2xl text-lg mb-8">
                {t('noCourses.description')}
              </p>
              <Link href="/bibliotheque">
                <button id="explore-library-btn" className="bg-purple-600 hover:bg-purple-700 text-white px-8 py-4 rounded-lg font-semibold text-lg shadow-lg hover:shadow-xl transition-all flex items-center gap-3">
                  <BookOpen className="h-6 w-6" />
                  {t('exploreLibrary')}
                </button>
              </Link>

            </div>
          </div>
        )}
      </div>
    </>
  );
}