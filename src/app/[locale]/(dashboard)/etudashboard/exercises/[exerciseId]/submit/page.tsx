// src/app/(dashboard)/etudashboard/exercises/[exerciseId]/submit/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useExercise, useSubmitExercise, useSubmissionPermission } from '@/hooks/useExercise';
import { useAuth } from '@/contexts/AuthContext';
import { ArrowLeft, Clock, FileText, CheckCircle, AlertCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTranslations, useLocale } from 'next-intl';
import { useLoading } from '@/contexts/LoadingContext';

export default function SubmitExercisePage() {
  const t = useTranslations('exerciseSubmit');
  const locale = useLocale();
  const params = useParams();
  const router = useRouter();
  const exerciseId = parseInt(params?.exerciseId as string);
  const { loading: authLoading } = useAuth();

  const {
    exercise,
    isLoading: exerciseLoading,
    error: exerciseError,
    refetch: refetchExercise
  } = useExercise(exerciseId);

  const {
    mutate: submitExercise,
    isPending: isSubmitting
  } = useSubmitExercise();

  const {
    canSubmit,
    reason,
    isLoading: permissionLoading,
    check: checkPermission
  } = useSubmissionPermission(exerciseId);

  const [answers, setAnswers] = useState<Record<number, string>>({});
  const { isLoading: globalLoading, startLoading, stopLoading } = useLoading();
  const [answeredCount, setAnsweredCount] = useState(0);

  useEffect(() => {
    if (exerciseId) {
      refetchExercise();
      checkPermission();
    }
  }, [exerciseId, refetchExercise, checkPermission]);

  useEffect(() => {
    if (exercise) {
      const initialAnswers: Record<number, string> = {};
      exercise.questions?.forEach((q) => {
        initialAnswers[q.id] = q.studentAnswer || '';
      });
      setAnswers(initialAnswers);
    }
  }, [exercise]);

  useEffect(() => {
    if (exercise) {
      const count = Object.values(answers).filter(v => v.trim()).length;
      setAnsweredCount(count);
    }
  }, [answers, exercise]);

  useEffect(() => {
    if (!permissionLoading && !canSubmit && reason) {
      toast.error(reason);
      router.push('/etudashboard/exercises');
    }
  }, [canSubmit, reason, permissionLoading, router]);

  const handleAnswerChange = (questionId: number, value: string) => {
    if (!exercise?.alreadySubmitted) {
      setAnswers(prev => ({
        ...prev,
        [questionId]: value
      }));
    }
  };

  const handleSubmit = async () => {
    if (!exercise || exercise.alreadySubmitted) return;

    const unansweredQuestions: number[] = [];
    exercise.questions?.forEach((q, index) => {
      if (!answers[q.id]?.trim()) {
        unansweredQuestions.push(index + 1);
      }
    });

    if (unansweredQuestions.length > 0) {
      toast.error(t('unansweredError', { numbers: unansweredQuestions.join(', ') }));
      return;
    }

    try {
      const formattedAnswers = Object.entries(answers)
        .filter(([_, answer]) => answer.trim())
        .map(([questionId, answer]) => ({
          questionId: parseInt(questionId),
          answer: answer.trim()
        }));

      const result = await submitExercise(
        exerciseId,
        formattedAnswers
      );

      if (result.success) {
        toast.success(t('submitSuccess'));
        await refetchExercise();
        setTimeout(() => {
          router.push('/etudashboard');
        }, 1500);
      } else {
        toast.error(result.message || t('submitError'));
      }
    } catch (err) {
      console.error('Erreur soumission:', err);
      const errorMessage = err instanceof Error ? err.message : t('submitError');
      toast.error(errorMessage);
    }
  };

  if (authLoading || exerciseLoading || permissionLoading || globalLoading) {
    return null;
  }

  if (exerciseError || !exercise) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-purple-50 to-white dark:from-gray-900 dark:to-gray-800 py-20 flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">{t('notFound.title')}</h2>
          <p className="text-gray-600 dark:text-gray-300 mb-6">
            {t('notFound.message')}
          </p>
          <button
            onClick={() => router.push('/etudashboard')}
            className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            {t('backToDashboard')}
          </button>
        </div>
      </div>
    );
  }

  if (exercise.alreadySubmitted) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-purple-50 to-white dark:from-gray-900 dark:to-gray-800 py-20 flex items-center justify-center">
        <div className="text-center max-w-md">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">{t('alreadySubmitted.title')}</h2>
          <p className="text-gray-600 dark:text-gray-300 mb-6">
            {t('alreadySubmitted.message', { date: new Date().toLocaleDateString(locale) })}
          </p>
          <div className="space-y-3">
            <button
              onClick={() => router.push('/etudashboard')}
              className="w-full px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              {t('viewSubmission')}
            </button>
            <button
              onClick={() => router.push('/etudashboard/exercises')}
              className="w-full px-6 py-3 border border-purple-600 text-purple-600 rounded-lg hover:bg-purple-50 transition-colors"
            >
              {t('viewOtherExercises')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-50 to-white dark:from-gray-900 dark:to-gray-800 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="mb-8">
          <button
            onClick={() => router.push('/etudashboard/exercises')}
            className="flex items-center gap-2 text-purple-600 hover:text-purple-700 mb-6 transition-colors"
          >
            <ArrowLeft size={20} />
            <span>{t('backToExercises')}</span>
          </button>

          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-purple-200 dark:border-gray-700 shadow-sm">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
              {exercise.title}
            </h1>

            {exercise.description && (
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                {exercise.description}
              </p>
            )}

            <div className="flex flex-wrap gap-4 text-sm">
              <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30 px-3 py-1.5 rounded-full">
                <Clock size={16} />
                <span>{t('dueDate')}: {new Date(exercise.dueDate || '').toLocaleDateString(locale)}</span>
              </div>

              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-3 py-1.5 rounded-full">
                <FileText size={16} />
                <span>{t('maxScore')}: {exercise.maxScore} {t('points')}</span>
              </div>

              <div className="flex items-center gap-2 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 px-3 py-1.5 rounded-full">
                <CheckCircle size={16} />
                <span>{exercise.questions?.length || 0} {t('questions')}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-6 bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {t('progress')}
            </span>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {answeredCount} / {exercise.questions?.length || 0} {t('answered')}
            </span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div
              className="bg-green-500 h-2 rounded-full transition-all duration-300"
              style={{
                width: `${(answeredCount / (exercise.questions?.length || 1)) * 100}%`
              }}
            />
          </div>
        </div>

        <div className="space-y-6 mb-8">
          {exercise.questions?.map((question, index) => (
            <div
              key={question.id}
              className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 hover:border-purple-300 dark:hover:border-purple-600 transition-colors"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex items-center justify-center w-8 h-8 bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300 rounded-full font-bold">
                      {index + 1}
                    </div>
                    <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      {question.type === 'TEXT' && t('questionType.text')}
                      {question.type === 'MULTIPLE_CHOICE' && t('questionType.multipleChoice')}
                      {question.type === 'CODE' && t('questionType.code')}
                    </span>
                  </div>

                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                    {question.text}
                  </h3>
                </div>

                <div className="px-3 py-1 bg-indigo-100 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 text-sm font-medium rounded-full">
                  {question.points} {question.points > 1 ? t('pointsPlural') : t('pointsSingular')}
                </div>
              </div>

              {question.type === 'TEXT' && (
                <textarea
                  value={answers[question.id] || ''}
                  onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                  className="w-full h-32 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                  placeholder={t('textPlaceholder')}
                />
              )}

              {question.type === 'MULTIPLE_CHOICE' && question.options && (
                <div className="space-y-2">
                  {question.options.map((option, optIndex) => (
                    <label
                      key={optIndex}
                      className={`flex items-center p-3 border rounded-lg cursor-pointer transition-all ${answers[question.id] === option
                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/30'
                        : 'border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                    >
                      <input
                        type="radio"
                        name={`question-${question.id}`}
                        value={option}
                        checked={answers[question.id] === option}
                        onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                        className="mr-3 w-4 h-4 text-purple-600 focus:ring-purple-500"
                      />
                      <span className="text-gray-700 dark:text-gray-300">{option}</span>
                    </label>
                  ))}
                </div>
              )}

              {question.type === 'CODE' && (
                <div>
                  <div className="mb-2 text-sm text-gray-600 dark:text-gray-400">
                    {t('codeHint')}
                  </div>
                  <textarea
                    value={answers[question.id] || ''}
                    onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                    className="w-full h-48 px-4 py-3 font-mono text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-900 text-gray-100 resize-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                    placeholder={t('codePlaceholder')}
                    spellCheck="false"
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="sticky bottom-6 bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-lg">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="text-sm text-gray-600 dark:text-gray-400">
              <span className="font-medium">
                {answeredCount} / {exercise.questions?.length || 0} {t('answered')}
              </span>
              {answeredCount === exercise.questions?.length && (
                <span className="ml-2 text-green-600 dark:text-green-400">
                  ✓ {t('readyToSubmit')}
                </span>
              )}
            </div>

            <button
              onClick={handleSubmit}
              disabled={isSubmitting || answeredCount < (exercise.questions?.length || 0)}
              className="px-8 py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-lg hover:from-green-600 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-md hover:shadow-lg transition-all"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  {t('submitting')}
                </div>
              ) : (
                t('submit')
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}