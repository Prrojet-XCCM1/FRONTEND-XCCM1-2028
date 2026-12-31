// components/professor/ProfileCard.tsx
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Users, Award, Clock, Activity, BarChart, TrendingUp } from 'lucide-react';
import { FaPen, FaSave } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { GestionDesUtilisateursService } from '@/lib/services/GestionDesUtilisateursService';
import { useTranslations, useLocale } from 'next-intl';
import { useTexteErreurImage } from '@/hooks/useTexteErreurImage';

export interface Professor {
  id: string;
  name: string;
  city: string;
  email?: string;
  university: string;
  grade: string;
  certification: string;
  totalStudents: number;
  activeStudents: number;
  participationRate: number;
  publications: number;
  photoUrl?: string;
  performanceDistribution: Array<{
    range: string;
    value: number;
    color: string;
  }>;
  averageProgress: number;
  totalExercises: number;
  completedStudents: number;
  pendingSubmissions?: number;
}

export interface CourseStat {
  courseId: number;
  courseTitle: string;
  courseCategory: string;
  totalEnrolled: number;
  activeStudents: number;
  participationRate: number;
  averageProgress: number;
  completedStudents: number;
  totalExercises: number;
  completionRate?: number;
  pendingEnrollments?: number;
  acceptedEnrollments?: number;
  rejectedEnrollments?: number;
}

interface ProfileCardProps {
  professor: Professor;
  coursesStats?: CourseStat[];
  onUpdate?: (updatedProfessor: Professor) => void;
}

export default function ProfileCard({ professor, coursesStats, onUpdate }: ProfileCardProps) {
  const t = useTranslations('teacherDashboard.profileCard');
  const tRegister = useTranslations('auth.register');
  const texteErreurImage = useTexteErreurImage();
  const locale = useLocale();
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editedProfessor, setEditedProfessor] = useState<Professor>(professor);
  const [activeTab, setActiveTab] = useState<'overview' | 'courses'>('overview');
  const [customGrade, setCustomGrade] = useState('');
  const defaultAvatar = '/images/prof.jpeg';

  const gradeOptions = [
    tRegister('grades.notSpecified'),
    tRegister('grades.other'),
    ...(locale === 'fr'
      ? ['Professeur des ecoles', 'Certifie (CAPES)', 'Agrege', 'Enseignant-Chercheur', 'Maitre de Conferences', 'Professeur des Universites', 'Doctorant']
      : ['School teacher', 'Certified teacher (CAPES)', 'Associate professor', 'Teacher-researcher', 'Senior lecturer', 'University professor', 'Doctoral student']),
  ];

  const handleEdit = () => {
    // On garde les valeurs actuelles pour les noms mais on peut vider le reste si souhaité
    // ou simplement s'assurer que l'utilisateur n'est pas "gêné" par les anciennes données.
    // L'utilisateur dit : "qu'il ne voit plus les ses anciens input car c'est gênant"
    // On va initialiser editedProfessor avec des chaines vides pour les champs optionnels.
    setEditedProfessor({
      ...professor,
      city: '',
      university: '',
      grade: '',
      certification: '',
    });
    setIsEditing(true);
  };

  const handleCancel = () => {
    setEditedProfessor(professor);
    setIsEditing(false);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const currentUser = localStorage.getItem('currentUser');
      if (currentUser) {
        const userData = JSON.parse(currentUser);

        // CRITIQUE: Utiliser userData.id (UUID) au lieu de editedProfessor.id (email)
        const userId = userData.id; // C'est l'UUID

        if (!userId) {
          throw new Error(t('userIdNotFound'));
        }

        const resolvedGrade = editedProfessor.grade === tRegister('grades.other')
          ? customGrade.trim()
          : editedProfessor.grade;

        const updatePayload = {
          firstName: editedProfessor.name.split(' ')[0],
          lastName: editedProfessor.name.split(' ').slice(1).join(' '),
          city: editedProfessor.city,
          university: editedProfessor.university,
          grade: resolvedGrade,
          certification: editedProfessor.certification,
          photoUrl: editedProfessor.photoUrl || defaultAvatar,
        };

        console.log('[ProfileCard] Envoi de la mise à jour au backend...', {
          userId: userId, // UUID maintenant
          userEmail: editedProfessor.id, // Email pour référence
          payload: updatePayload
        });

        // Utiliser l'UUID (userData.id) au lieu de l'email (editedProfessor.id)
        const response = await GestionDesUtilisateursService.updateUser1(
          userId, // UUID ici
          updatePayload
        );

        console.log('[ProfileCard] Réponse du backend reçue:', response);

        if (!response.success) {
          console.error('[ProfileCard] Échec de la mise à jour du profil:', response);
          throw new Error(response.error || t('profileUpdateError'));
        }

        // Mettre à jour le localStorage avec les nouvelles données
        const updatedUser = {
          ...userData,
          ...updatePayload,
          name: `${updatePayload.firstName} ${updatePayload.lastName}`.trim()
        };
        localStorage.setItem('currentUser', JSON.stringify(updatedUser));

        setIsEditing(false);

        if (onUpdate) {
          // Mettre à jour aussi l'objet professor localement
          onUpdate({
            ...editedProfessor,
            name: updatedUser.name,
            city: updatePayload.city,
            university: updatePayload.university,
            grade: updatePayload.grade,
            certification: updatePayload.certification,
            photoUrl: updatePayload.photoUrl
          });
        }

        toast.success(t('profileUpdateSuccess'));
      }
    } catch (error) {
      console.error('Erreur lors de la sauvegarde:', error);
      toast.error(error instanceof Error ? error.message : t('profileUpdateError'));
    } finally {
      setIsSaving(false);
    }
  };
  const handleChange = (field: keyof Professor, value: string | number) => {
    setEditedProfessor({
      ...editedProfessor,
      [field]: value
    });
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const localUrl = URL.createObjectURL(file);
      setEditedProfessor(prev => ({
        ...prev,
        photoUrl: localUrl
      }));

      console.log('[ProfileCard] Photo sélectionnée, preview locale activée');

      const { FichiersService } = await import('@/lib/services/FichiersService');

      const validation = FichiersService.validerImage(file);
      if (!validation.valid) {
        console.warn('[ProfileCard] Validation de fichier échouée:', validation.error);
        toast.error(texteErreurImage(validation.code, t('invalidFile')));
        return;
      }

      const url = await FichiersService.deposer(file, 'profil');

      console.log('[ProfileCard] Upload terminé, mise à jour de l\'URL d\'édition:', url);
      setEditedProfessor(prev => ({
        ...prev,
        photoUrl: url
      }));

      toast.success(t('photoUploadSuccess'));
    } catch (error) {
      console.error('Erreur lors de l\'upload:', error);
      toast.error(texteErreurImage(error, t('photoUploadError')));
    }
  };

  const handleNameChange = (field: 'firstName' | 'lastName', value: string) => {
    const names = editedProfessor.name.split(' ');
    if (field === 'firstName') {
      const newName = `${value} ${names[1] || ''}`;
      setEditedProfessor({
        ...editedProfessor,
        name: newName.trim()
      });
    } else {
      const newName = `${names[0] || ''} ${value}`;
      setEditedProfessor({
        ...editedProfessor,
        name: newName.trim()
      });
    }
  };

  // Fonction pour gérer la navigation vers les détails du cours
  const handleViewCourseDetails = (courseId: number) => {
    router.push(`teacher/course/${courseId}/analytics`);
  };

  return (
    <div id="profile-card" className="bg-white dark:bg-gray-800 rounded-2xl p-4 sm:p-8 shadow-sm dark:shadow-gray-900/50 border border-purple-200 dark:border-gray-700">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <h2 className="text-2xl font-bold text-purple-700 dark:text-purple-400">{t('title')}</h2>
        {!isEditing ? (
          <button
            onClick={handleEdit}
            className="bg-purple-600 dark:bg-purple-500 text-white px-6 py-3 rounded-lg font-semibold hover:bg-purple-700 dark:hover:bg-purple-600 transition-colors shadow-lg flex items-center gap-2"
          >
            <FaPen size={20} /> {t('edit')}
          </button>
        ) : (
          <div className="flex gap-3">
            <button
              onClick={handleCancel}
              className="bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-6 py-3 rounded-lg font-semibold hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
            >
              {t('cancel')}
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-green-600 dark:bg-green-500 text-white px-6 py-3 rounded-lg font-semibold hover:bg-green-700 dark:hover:bg-green-600 transition-colors disabled:opacity-50 shadow-lg"
            >
              {isSaving ? (
                `${t('save')}...`
              ) : (
                <span className="flex items-center gap-2">
                  <FaSave size={20} /> {t('save')}
                </span>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Onglets */}
      <div className="flex border-b border-gray-200 dark:border-gray-700 mb-6">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-6 py-3 font-semibold transition-colors ${activeTab === 'overview'
            ? 'text-purple-600 dark:text-purple-400 border-b-2 border-purple-600 dark:border-purple-400'
            : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-300'
            }`}
        >
          {t('overview')}
        </button>
        <button
          onClick={() => setActiveTab('courses')}
          className={`px-6 py-3 font-semibold transition-colors ${activeTab === 'courses'
            ? 'text-purple-600 dark:text-purple-400 border-b-2 border-purple-600 dark:border-purple-400'
            : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-300'
            }`}
        >
          {t('coursesStatsTab')}
        </button>
      </div>

      {activeTab === 'overview' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: Profile Image & Basic Info */}
          <div id="profile-info" className="space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-purple-200 dark:border-gray-700">
              <div className="relative w-32 h-32 mx-auto mb-4">
                <img
                  src={editedProfessor.photoUrl || defaultAvatar}
                  alt={editedProfessor.name}
                  className="w-full h-full rounded-full object-cover border-2 border-purple-200 dark:border-purple-500"
                />

                {isEditing && (
                  <label
                    htmlFor="prof-photo-upload"
                    className="absolute bottom-0 right-0 bg-purple-600 dark:bg-purple-500 text-white rounded-full p-2 cursor-pointer hover:bg-purple-700 dark:hover:bg-purple-600 transition-colors shadow-lg"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-5 w-5"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                    </svg>
                    <input
                      id="prof-photo-upload"
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="text-center">
                {isEditing ? (
                  <div className="mt-2 space-y-2">
                    <input
                      type="text"
                      value={editedProfessor.name.split(' ')[0]}
                      onChange={(e) => handleNameChange('firstName', e.target.value)}
                      className="w-full px-3 py-2 text-center text-xl font-bold text-gray-800 dark:text-white bg-white dark:bg-gray-700 border border-purple-300 dark:border-purple-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder={t('firstName')}
                    />
                    <input
                      type="text"
                      value={editedProfessor.name.split(' ').slice(1).join(' ')}
                      onChange={(e) => handleNameChange('lastName', e.target.value)}
                      className="w-full px-3 py-2 text-center text-xl font-bold text-gray-800 dark:text-white bg-white dark:bg-gray-700 border border-purple-300 dark:border-purple-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder={t('lastName')}
                    />
                  </div>
                ) : (
                  <h3 className="text-2xl font-bold text-gray-800 dark:text-white mt-2">{editedProfessor.name}</h3>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 border border-purple-200 dark:border-purple-900/30">
                <p className="text-sm text-purple-600 dark:text-purple-400 font-semibold mb-2">{t('city')}:</p>
                {isEditing ? (
                  <input
                    type="text"
                    value={editedProfessor.city}
                    onChange={(e) => handleChange('city', e.target.value)}
                    className="w-full px-3 py-2 border border-purple-300 dark:border-purple-500 bg-white dark:bg-gray-700 text-gray-800 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 font-semibold"
                    placeholder={t('current', { value: professor.city || t('notSpecified') })}
                  />
                ) : (
                  <p className="font-semibold text-gray-800 dark:text-white">{editedProfessor.city || professor.city || t('notSpecified')}</p>
                )}
              </div>

              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 border border-purple-200 dark:border-purple-900/30">
                <p className="text-sm text-purple-600 dark:text-purple-400 font-semibold mb-2">{t('university')}:</p>
                {isEditing ? (
                  <input
                    type="text"
                    value={editedProfessor.university}
                    onChange={(e) => handleChange('university', e.target.value)}
                    className="w-full px-3 py-2 border border-purple-300 dark:border-purple-500 bg-white dark:bg-gray-700 text-gray-800 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 font-semibold"
                    placeholder={t('current', { value: professor.university || t('notSpecified') })}
                  />
                ) : (
                  <p className="font-semibold text-gray-800 dark:text-white">{editedProfessor.university || professor.university || t('notSpecified')}</p>
                )}
              </div>

              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 border border-purple-200 dark:border-purple-900/30">
                <p className="text-sm text-purple-600 dark:text-purple-400 font-semibold mb-2">{t('grade')}:</p>
                {isEditing ? (
                  <>
                    <select
                      value={editedProfessor.grade || ''}
                      onChange={(e) => handleChange('grade', e.target.value)}
                      className="w-full px-3 py-2 border border-purple-300 dark:border-purple-500 bg-white dark:bg-gray-700 text-gray-800 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 font-semibold"
                    >
                      <option value="">{t('current', { value: professor.grade || t('notSpecified') })}</option>
                      {gradeOptions.map((grade) => (
                        <option key={grade} value={grade}>{grade}</option>
                      ))}
                    </select>
                    {editedProfessor.grade === tRegister('grades.other') && (
                      <input
                        type="text"
                        value={customGrade}
                        onChange={(e) => setCustomGrade(e.target.value)}
                        placeholder={tRegister('placeholders.customGrade')}
                        className="w-full mt-2 px-3 py-2 border border-purple-300 dark:border-purple-500 bg-white dark:bg-gray-700 text-gray-800 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 font-semibold"
                      />
                    )}
                  </>
                ) : (
                  <p className="font-semibold text-gray-800 dark:text-white">{editedProfessor.grade || professor.grade || t('notSpecified')}</p>
                )}
              </div>

              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 border border-purple-200 dark:border-purple-900/30">
                <p className="text-sm text-purple-600 dark:text-purple-400 font-semibold mb-2">{t('certification')}:</p>
                {isEditing ? (
                  <input
                    type="text"
                    value={editedProfessor.certification}
                    onChange={(e) => handleChange('certification', e.target.value)}
                    className="w-full px-3 py-2 border border-purple-300 dark:border-purple-500 bg-white dark:bg-gray-700 text-gray-800 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 font-semibold"
                    placeholder={t('current', { value: professor.certification || t('notSpecified') })}
                  />
                ) : (
                  <p className="font-semibold text-gray-800 dark:text-white">{editedProfessor.certification || professor.certification || t('notSpecified')}</p>
                )}
              </div>

              {/* Adresse e-mail */}
              {professor.email && (
                <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-lg p-4 border border-indigo-100 dark:border-indigo-900/30">
                  <p className="text-sm text-indigo-600 dark:text-indigo-400 font-semibold mb-1">{t('emailLabel')}</p>
                  <p className="text-sm font-semibold text-gray-800 dark:text-white break-all">{professor.email}</p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Stats & Performance */}
          <div className="lg:col-span-2 space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-2xl p-6 border border-purple-200 dark:border-purple-900/30">
                <div className="w-16 h-16 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mb-4">
                  <Users className="text-purple-600 dark:text-purple-400" size={32} />
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{t('studentsLabel')}</p>
                <p className="text-4xl font-bold text-purple-600 dark:text-purple-400">
                  {editedProfessor.totalStudents > 0 ? editedProfessor.totalStudents : t('none')}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {editedProfessor.publications > 0
                    ? t('publishedCoursesLabel', { count: editedProfessor.publications })
                    : t('nonePublishedCourse')}
                </p>
              </div>

              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-2xl p-6 border border-purple-200 dark:border-purple-900/30">
                <div className="w-16 h-16 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mb-4">
                  <Activity className="text-purple-600 dark:text-purple-400" size={32} />
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{t('participationRate')}</p>
                <p className="text-4xl font-bold text-purple-600 dark:text-purple-400">
                  {editedProfessor.participationRate}%
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {editedProfessor.activeStudents > 0
                    ? t('activeStudents', { count: editedProfessor.activeStudents })
                    : t('noneActiveStudent')}
                </p>
              </div>

              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-2xl p-6 border border-purple-200 dark:border-purple-900/30">
                <div className="w-16 h-16 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mb-4">
                  <Award className="text-purple-600 dark:text-purple-400" size={32} />
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{t('publishedCoursesTitle')}</p>
                <p className="text-4xl font-bold text-purple-600 dark:text-purple-400">
                  {editedProfessor.publications}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {t('coursesCreated')}
                </p>
              </div>
            </div>

            {/* Additional Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-2xl p-6 border border-purple-200 dark:border-purple-900/30">
                <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mb-4">
                  <BarChart className="text-purple-600 dark:text-purple-400" size={24} />
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{t('averageProgress')}</p>
                <p className="text-3xl font-bold text-purple-600 dark:text-purple-400">
                  {editedProfessor.averageProgress}%
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {t('allCoursesAverage')}
                </p>
              </div>

              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-2xl p-6 border border-purple-200 dark:border-purple-900/30">
                <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mb-4">
                  <TrendingUp className="text-purple-600 dark:text-purple-400" size={24} />
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{t('exercisesLabel')}</p>
                <p className="text-3xl font-bold text-purple-600 dark:text-purple-400">
                  {editedProfessor.totalExercises}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {editedProfessor.totalExercises > 0
                    ? t('inCourses', { count: editedProfessor.publications })
                    : t('noneExerciseCreated')}
                </p>
              </div>
            </div>

            {/* Additional Completion Stats */}
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-2xl p-6 border border-purple-200 dark:border-purple-900/30">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                <div>
                  <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mb-4">
                    <Clock className="text-purple-600 dark:text-purple-400" size={24} />
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{t('completedStudents')}</p>
                  <p className="text-3xl font-bold text-purple-600 dark:text-purple-400">
                    {editedProfessor.completedStudents}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {t('completedCoursesHint')}
                  </p>
                </div>
                <div>
                  <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mb-4">
                    <div className="text-purple-600 dark:text-purple-400 text-xl">📈</div>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{t('completionRateLabel')}</p>
                  <p className="text-3xl font-bold text-purple-600 dark:text-purple-400">
                    {editedProfessor.totalStudents > 0
                      ? `${Math.round((editedProfessor.completedStudents / editedProfessor.totalStudents) * 100)}%`
                      : '0%'}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {t('completionRateHint')}
                  </p>
                </div>
              </div>
            </div>

            {/* Performance Distribution - Seulement si on a des données */}
            {(editedProfessor.performanceDistribution.some(item => item.value > 0) || editedProfessor.publications > 0) && (
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-2xl p-8 border border-purple-200 dark:border-purple-900/30">
                <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-6">{t('performanceDistribution')}</h3>

                {/* Chart */}
                <div className="flex justify-center mb-8">
                  <div className="relative w-48 h-48">
                    <svg className="w-48 h-48 -rotate-90" viewBox="0 0 100 100">
                      {editedProfessor.performanceDistribution.map((item, index, array) => {
                        const previousValues = array.slice(0, index).reduce((sum, i) => sum + i.value, 0);
                        const circumference = 2 * Math.PI * 40;
                        const strokeDasharray = `${(item.value * circumference) / 100} ${circumference}`;
                        const strokeDashoffset = `-${(previousValues * circumference) / 100}`;

                        // Déterminer la couleur basée sur la plage
                        let strokeColor = '#7c3aed'; // Couleur par défaut purple-600
                        if (item.range === 'Bien') strokeColor = '#a78bfa'; // purple-400
                        if (item.range === 'Passable') strokeColor = '#c4b5fd'; // purple-300
                        if (item.range === 'Faible') strokeColor = '#ddd6fe'; // purple-200

                        return (
                          <circle
                            key={index}
                            cx="50"
                            cy="50"
                            r="40"
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth="20"
                            strokeDasharray={strokeDasharray}
                            strokeDashoffset={strokeDashoffset}
                          />
                        );
                      })}
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-2xl font-bold text-gray-800 dark:text-white">
                        {editedProfessor.performanceDistribution.length > 0
                          ? `${Math.round(editedProfessor.performanceDistribution.reduce((sum, item) => sum + item.value, 0) / editedProfessor.performanceDistribution.length)}%`
                          : '0%'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Legend */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {editedProfessor.performanceDistribution.map((item, index) => (
                    <div key={index} className="flex items-center gap-3">
                      <div className={`w-4 h-4 ${item.color} rounded`}></div>
                      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{item.range}</span>
                      <span className="text-sm font-bold text-purple-600 dark:text-purple-400 ml-auto">
                        {item.value}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Message si aucune donnée */}
            {editedProfessor.publications === 0 && (
              <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-2xl p-6 border border-yellow-200 dark:border-yellow-900/30">
                <h3 className="text-lg font-bold text-yellow-800 dark:text-yellow-400 mb-3">📚 {t('startTeachingTitle')}</h3>
                <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-3">
                  {t('startTeachingDesc')}
                </p>
                <ul className="text-sm text-yellow-600 dark:text-yellow-400 space-y-1 list-disc pl-5">
                  <li>{t('startTeachingItem1')}</li>
                  <li>{t('startTeachingItem2')}</li>
                  <li>{t('startTeachingItem3')}</li>
                  <li>{t('startTeachingItem4')}</li>
                </ul>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Tab: Statistiques par Cours */
        <div className="space-y-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-bold text-gray-800 dark:text-white">
              {t('coursesStatsTitle')}
            </h3>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {t('coursesCount', { count: coursesStats?.length || 0 })}
            </span>
          </div>

          {coursesStats && coursesStats.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {coursesStats.map((courseItem) => (
                <div key={courseItem.courseId} className="bg-purple-50 dark:bg-purple-900/20 rounded-2xl p-6 border border-purple-200 dark:border-purple-900/30 hover:border-purple-300 dark:hover:border-purple-500 transition-colors">
                  <h4 className="font-bold text-gray-800 dark:text-white mb-4 text-lg truncate">
                    {courseItem.courseTitle}
                  </h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                    {courseItem.courseCategory}
                  </p>

                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white dark:bg-gray-700 p-3 rounded-lg">
                        <p className="text-xs text-gray-500 dark:text-gray-400">{t('enrolled')}</p>
                        <p className="text-2xl font-bold text-gray-800 dark:text-white">
                          {courseItem.totalEnrolled}
                        </p>
                      </div>
                      <div className="bg-white dark:bg-gray-700 p-3 rounded-lg">
                        <p className="text-xs text-gray-500 dark:text-gray-400">{t('active')}</p>
                        <p className="text-2xl font-bold text-gray-800 dark:text-white">
                          {courseItem.activeStudents}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600 dark:text-gray-400">{t('participation')}</span>
                        <span className="font-semibold text-purple-600 dark:text-purple-400">
                          {courseItem.participationRate}%
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-purple-600 dark:bg-purple-500 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${courseItem.participationRate}%` }}
                        ></div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600 dark:text-gray-400">{t('progression')}</span>
                        <span className="font-semibold text-green-600 dark:text-green-400">
                          {courseItem.averageProgress}%
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-green-600 dark:bg-green-500 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${courseItem.averageProgress}%` }}
                        ></div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-sm">
                      <div className="text-center">
                        <p className="text-gray-500 dark:text-gray-400">{t('completedTitle')}</p>
                        <p className="font-bold text-gray-800 dark:text-white">
                          {courseItem.completedStudents}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-gray-500 dark:text-gray-400">{t('exercisesTitle')}</p>
                        <p className="font-bold text-gray-800 dark:text-white">
                          {courseItem.totalExercises}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-gray-500 dark:text-gray-400">{t('rate')}</p>
                        <p className="font-bold text-gray-800 dark:text-white">
                          {courseItem.totalEnrolled > 0
                            ? `${Math.round((courseItem.completedStudents / courseItem.totalEnrolled) * 100)}%`
                            : '0%'}
                        </p>
                      </div>
                    </div>

                    {/* Enrollment Breakdown */}
                    {(courseItem.pendingEnrollments !== undefined ||
                      courseItem.acceptedEnrollments !== undefined ||
                      courseItem.rejectedEnrollments !== undefined) && (
                        <div className="mt-2 rounded-xl bg-white dark:bg-gray-700 p-3 border border-gray-100 dark:border-gray-600">
                          <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wide mb-2">{t('enrollments')}</p>
                          <div className="grid grid-cols-3 gap-2 text-xs text-center">
                            <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg py-2">
                              <p className="font-bold text-amber-700 dark:text-amber-400 text-lg">{courseItem.pendingEnrollments ?? 0}</p>
                              <p className="text-amber-600 dark:text-amber-500">{t('pending')}</p>
                            </div>
                            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg py-2">
                              <p className="font-bold text-green-700 dark:text-green-400 text-lg">{courseItem.acceptedEnrollments ?? 0}</p>
                              <p className="text-green-600 dark:text-green-500">{t('accepted')}</p>
                            </div>
                            <div className="bg-red-50 dark:bg-red-900/20 rounded-lg py-2">
                              <p className="font-bold text-red-700 dark:text-red-400 text-lg">{courseItem.rejectedEnrollments ?? 0}</p>
                              <p className="text-red-600 dark:text-red-500">{t('rejected')}</p>
                            </div>
                          </div>
                        </div>
                      )}

                    <button
                      onClick={() => handleViewCourseDetails(courseItem.courseId)}
                      className="w-full mt-4 px-4 py-2 bg-purple-600 dark:bg-purple-500 text-white text-sm rounded-lg font-semibold hover:bg-purple-700 dark:hover:bg-purple-600 transition-colors"
                    >
                      {t('viewFullDetails')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-24 h-24 mx-auto mb-4 text-gray-400 dark:text-gray-600">
                <svg className="w-full h-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
                </svg>
              </div>
              <p className="text-gray-600 dark:text-gray-400 mb-2">
                {t('noCourseStats')}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-500 mb-4">
                {t('noCourseStatsHint')}
              </p>
              <button
                onClick={() => window.location.href = '/editor'}
                className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 dark:bg-purple-500 text-white text-sm rounded-lg font-semibold hover:bg-purple-700 dark:hover:bg-purple-600 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                {t('createCourse')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
