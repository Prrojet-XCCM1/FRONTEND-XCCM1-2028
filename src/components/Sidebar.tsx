// components/Sidebar.tsx
'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Home, User, BookOpen, Calendar, Users as LucideUsers, FileText, FolderOpen, FolderGit2, Bell, School, GraduationCap, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { usePendingCount } from '@/hooks/usePendingCount';
import { useTeacherInvitations } from '@/hooks/useTeacherInvitations';
import { useNotifications } from '@/contexts/NotificationsContext';

interface SidebarProps {
  userRole: 'student' | 'professor';
  userName: string;
  userLevel: string;
  activeTab?: string;
  /** Sur un petit écran, la barre est un tiroir ouvert par le bouton Menu du tableau de bord. */
  ouvert?: boolean;
  onFermer?: () => void;
}

export default function Sidebar({ userRole, userName, userLevel, activeTab, ouvert = false, onFermer }: SidebarProps) {
  const t = useTranslations('sidebar');
  const [photoUrl, setPhotoUrl] = useState<string>('/images/pp.jpeg');
  const { pendingCount } = usePendingCount();
  const { invitationsCount } = useTeacherInvitations();
  const { unread } = useNotifications();
  // Une invitation a aussi sa notification, mais elle attend encore une réponse quand celle-ci est lue
  const notificationsCount = Math.max(unread, invitationsCount);

  useEffect(() => {
    const currentUser = localStorage.getItem('currentUser');
    if (currentUser) {
      try {
        const userData = JSON.parse(currentUser);
        if (userData.photoUrl) {
          setPhotoUrl(userData.photoUrl);
        }
      } catch (error) {
        console.error('Erreur lors du chargement de la photo:', error);
      }
    }
  }, []);

  const studentMenuItems = [
    { id: 'accueil', label: t('student.home'), icon: Home, href: '/etudashboard' },
    { id: 'profil', label: t('student.profile'), icon: User, href: '/etudashboard/profil' },
    { id: 'cours', label: t('student.courses'), icon: BookOpen, href: '/etudashboard/cours' },
    { id: 'classes', label: t('student.classes'), icon: School, href: '/etudashboard/classes' },
    { id: 'echeances', label: t('student.deadlines'), icon: Calendar, href: '/etudashboard/echeances' },
    { id: 'notifications', label: t('student.notifications'), icon: Bell, href: '/etudashboard/notifications' },
  ];

  const professorMenuItems = [
    { id: 'accueil', label: t('teacher.home'), icon: Home, href: '/profdashboard?tab=accueil' },
    { id: 'inscriptions', label: t('teacher.enrollments'), icon: LucideUsers, href: '/profdashboard?tab=inscriptions' },
    { id: 'etudiants', label: t('teacher.students'), icon: GraduationCap, href: '/profdashboard?tab=etudiants' },
    { id: 'classes', label: t('teacher.classes'), icon: FolderOpen, href: '/profdashboard?tab=classes' },
    { id: 'exercices', label: t('teacher.exercises'), icon: FileText, href: '/profdashboard?tab=exercices' },
    { id: 'compositions', label: t('teacher.compositions'), icon: BookOpen, href: '/profdashboard?tab=compositions' },
    { id: 'projets', label: t('teacher.projects'), icon: FolderGit2, href: '/profdashboard?tab=projets' },
    { id: 'notifications', label: t('teacher.notifications') || 'Notifications', icon: Bell, href: '/profdashboard?tab=notifications' },
  ];

  // Les identifiants servent au guide de prise en main : seulement sur la barre des grands écrans
  const contenu = (ids: boolean) => (
    <>
      {/* Logo */}
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 flex items-center justify-center relative bg-white dark:bg-gray-700 rounded-lg shadow-sm border border-purple-100 dark:border-gray-600 overflow-hidden">
          <Image
            src="/images/Capture.png"
            alt="XCCM Logo"
            width={44}
            height={44}
            className="object-contain"
          />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">XCCM</h1>
          <p className="text-xs text-purple-600 dark:text-purple-400">{t('online')}</p>
        </div>
      </div>

      {/* User Profile */}
      <div id={ids ? 'user-profile' : undefined} className="bg-white dark:bg-gray-800 rounded-lg p-4 mb-6 shadow-sm dark:shadow-gray-900/50 border border-purple-200 dark:border-gray-700">

        <div className="flex items-center gap-3">
          <Image
            src={photoUrl}
            alt={userName}
            width={48}
            height={48}
            className="w-12 h-12 rounded-full object-cover border-2 border-purple-200 dark:border-purple-500"
          />
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-white">{userName}</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">{userLevel}</p>
          </div>
        </div>
      </div>

      {/* Menu Principal */}

      <nav id={ids ? 'sidebar-nav' : undefined}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-xs uppercase text-gray-500 dark:text-gray-400 font-semibold">{t('mainMenu')}</p>
        </div>

        <ul className="space-y-2">
          {(userRole === 'student' ? studentMenuItems : professorMenuItems).map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  onClick={onFermer}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive
                    ? 'bg-purple-600 dark:bg-purple-500 text-white shadow-lg'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-purple-100 dark:hover:bg-gray-700'
                    }`}
                >
                  <Icon size={20} />
                  <span className="flex-1">{item.label}</span>
                  {item.id === 'inscriptions' && pendingCount > 0 && (
                    <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] h-[18px] flex items-center justify-center animate-pulse shadow-sm">
                      {pendingCount > 9 ? '9+' : pendingCount}
                    </span>
                  )}
                  {item.id === 'notifications' && notificationsCount > 0 && (
                    <span className="bg-amber-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] h-[18px] flex items-center justify-center animate-pulse shadow-sm">
                      {notificationsCount > 9 ? '9+' : notificationsCount}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );

  const fond = 'bg-gradient-to-b from-purple-100 to-purple-200 dark:from-gray-800 dark:to-gray-900 text-gray-900 dark:text-white p-6';

  return (
    <>
      <aside className={`hidden lg:block w-72 shrink-0 min-h-screen border-r border-purple-200 dark:border-gray-700 ${fond}`}>
        {contenu(true)}
      </aside>
      {ouvert && (
        <div className="lg:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true">
          <button type="button" aria-label={t('closeMenu')} onClick={onFermer} className="absolute inset-0 bg-black/40" />
          <aside className={`absolute left-0 top-0 h-full w-72 max-w-[85vw] overflow-y-auto shadow-2xl ${fond}`}>
            <button type="button" onClick={onFermer} aria-label={t('closeMenu')}
                    className="absolute top-4 right-4 p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-purple-200 dark:hover:bg-gray-700">
              <X size={20} />
            </button>
            {contenu(false)}
          </aside>
        </div>
      )}
    </>
  );
}
