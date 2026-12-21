// contexts/AuthContext.tsx
'use client';
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AuthControllerService } from '@/lib';
import type {
  AuthenticationResponse,
  StudentRegisterRequest,
  TeacherRegisterRequest
} from '@/lib';
import {
  setAuthToken,
  getAuthToken,
  clearAuthToken,
  initializeAuth,
  decodeToken,
  isTokenExpired
} from '@/utils/authHelpers';
import { OpenAPI } from '@/lib/core/OpenAPI';
import Cookies from 'js-cookie';

interface User {
  id: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  firstName?: string;
  lastName?: string;
  photoUrl?: string;
  city?: string;
  university?: string;
  specialization?: string;
  grade?: string;
  subjects?: string[];
  certification?: string;
  registrationDate?: string;
  lastLogin?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  isVisitor: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithToken: (token: string) => void;
  logout: () => void;
  registerStudent: (data: StudentRegisterRequest) => Promise<void>;
  registerTeacher: (data: TeacherRegisterRequest) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};


export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // ==========================================
  // 🔥 Initialisation - Restaurer la session
  // ==========================================
  useEffect(() => {
    const restoreSession = async () => {
      try {
        initializeAuth();
        const savedToken = getAuthToken();

        if (savedToken && !isTokenExpired(savedToken)) {
          const decoded = decodeToken(savedToken);

          // Try to get the full profile from localStorage saved during login
          const savedUserJSON = localStorage.getItem('currentUser');
          const savedUser = savedUserJSON ? JSON.parse(savedUserJSON) : null;
          console.log('🔄 Restauration session depuis token/localStorage:', { savedToken, savedUser });

          if (decoded) {
            const rawRole = String(decoded.role || '').toLowerCase();
            const isAdmin = rawRole.includes('admin');
            const isTeacher = rawRole.includes('teacher') || rawRole.includes('professor');

            // HYBRID APPROACH: Use localStorage data if available, otherwise token
            const restoredUser: User = {
              id: decoded.id || savedUser?.id || '',
              email: decoded.email || savedUser?.email || '',
              role: isAdmin ? 'admin' : (isTeacher ? 'teacher' : 'student'),
              // Merge missing fields from savedUser
              firstName: savedUser?.firstName || decoded.firstName || '',
              lastName: savedUser?.lastName || decoded.lastName || '',
              photoUrl: savedUser?.photoUrl || decoded.photoUrl || '',
              city: savedUser?.city || decoded.city || '',
              university: savedUser?.university || decoded.university || '',
              grade: savedUser?.grade || decoded.grade || '',
              certification: savedUser?.certification || decoded.certification || '',
            };

            setUser(restoredUser);
            setToken(savedToken);
            console.log('✅ Session restaurée avec succès');
          }
        }
      } catch (error) {
        console.error('❌ Erreur restoration session:', error);
        logout();
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  // ==========================================
  // 🔥 Fonction de Login
  // ==========================================
  const login = async (email: string, password: string): Promise<void> => {
    try {
      console.log('🔐 Tentative de connexion:', email);

      // Supprimer tout token périmé avant la tentative de login
      // (un token expiré en header Authorization ferait rejeter la requête avec 401)
      OpenAPI.TOKEN = undefined;

      const response = await AuthControllerService.login({
        email,
        password,
      });

      if (!response) {
        throw new Error('Aucune réponse du serveur. Veuillez vérifier votre connexion.');
      }

      // Supporter à la fois le format enveloppé { data: ... } et le format direct { token: ... }
      const authData = ((response as any).data || response) as AuthenticationResponse;
      console.log('🎫 Données auth extraites:', { ...authData, token: authData.token ? '***' : 'manquant' });

      if (!authData || !authData.token) {
        console.error('❌ Structure de réponse invalide ou token manquant:', response);
        const errorMsg = (response as any)?.message || 'Erreur : Le serveur n\'a pas renvoyé de jeton de session.';
        throw new Error(errorMsg);
      }

      // Configurer le token
      setAuthToken(authData.token);
      setToken(authData.token);
      console.log('authdata object:', authData);

      // Créer l'objet utilisateur
      const rawRole = String(authData.role || '').toLowerCase();
      const isAdmin = rawRole.includes('admin');
      const isTeacher = rawRole.includes('teacher') || rawRole.includes('professor');
      const loggedUser: User = {
        id: authData.id || '',
        email: authData.email || email,
        role: isAdmin ? 'admin' : (isTeacher ? 'teacher' : 'student'),
        firstName: authData.firstName,
        lastName: authData.lastName,
        photoUrl: authData.photoUrl,
        city: authData.city,
        university: authData.university,
        specialization: authData.specialization,
        grade: authData.grade,
        subjects: authData.subjects,
        certification: authData.certification,
        registrationDate: authData.registrationDate,
        lastLogin: authData.lastLogin,
      };

      setUser(loggedUser);

      // Sauvegarder également dans localStorage pour compatibilité avec le code de l'interface qui ne lit pas encore le token
      localStorage.setItem('currentUser', JSON.stringify(loggedUser));
      localStorage.setItem('userRole', loggedUser.role);

      // S'assurer que le vieux cookie est supprimé
      Cookies.remove('currentUser');

      console.log('✅ Connexion API réussie - Rôle:', loggedUser.role);
    } catch (error) {
      console.error('❌ Erreur login:', error);
      clearAuthToken();
      setUser(null);
      setToken(null);
      throw error;
    }
  };

  // ==========================================
  // 🔥 Fonction de Logout
  // ==========================================
  const logout = (): void => {
    console.log('🚪 Déconnexion');

    // Vérifier le rôle avant de nettoyer
    const isAdmin = user?.role === 'admin';

    clearAuthToken();
    setUser(null);
    setToken(null);

    // Nettoyer localStorage
    localStorage.removeItem('currentUser');
    localStorage.removeItem('userRole');

    // Rediriger immédiatement vers la page d'accueil (landing page)
    // On utilise window.location.href pour forcer un rechargement complet
    // et éviter que les useEffect des dashboards ne redirigent vers /login
    window.location.href = '/';
  };

  // ==========================================
  // 🔥 Login avec token OAuth (Google / GitHub)
  // ==========================================
  const loginWithToken = (jwtToken: string): void => {
    try {
      if (!jwtToken) throw new Error('Token manquant');

      setAuthToken(jwtToken);
      setToken(jwtToken);

      const decoded = decodeToken(jwtToken);
      if (!decoded) throw new Error('Token invalide');

      const rawRole = String(decoded.role || '').toLowerCase();
      const isAdmin = rawRole.includes('admin');
      const isTeacher = rawRole.includes('teacher') || rawRole.includes('professor');

      const oauthUser: User = {
        id: decoded.id || decoded.sub || '',
        email: decoded.email || '',
        role: isAdmin ? 'admin' : (isTeacher ? 'teacher' : 'student'),
        firstName: decoded.firstName || decoded.given_name || '',
        lastName: decoded.lastName || decoded.family_name || '',
        photoUrl: decoded.photoUrl || decoded.picture || '',
      };

      setUser(oauthUser);
      localStorage.setItem('currentUser', JSON.stringify(oauthUser));
      localStorage.setItem('userRole', oauthUser.role);
      Cookies.remove('currentUser');
      console.log('✅ Connexion OAuth réussie:', oauthUser.email);
    } catch (error) {
      console.error('❌ Erreur loginWithToken:', error);
      clearAuthToken();
      setUser(null);
      setToken(null);
      throw error;
    }
  };

  // ==========================================
  // 🔥 Register Student
  // ==========================================
  const registerStudent = async (data: StudentRegisterRequest): Promise<void> => {
    try {
      console.log('📝 Inscription étudiant:', data.email);

      const response = await AuthControllerService.registerStudent(data);

      if (!response.data) {
        throw new Error(response.message);
      }

      const authData: AuthenticationResponse = response.data;

      if (authData.token) {
        // Auto-login après inscription
        setAuthToken(authData.token);
        setToken(authData.token);

        const newUser: User = {
          id: authData.id || '',
          email: authData.email || data.email,
          role: 'student',
          firstName: authData.firstName || data.firstName,
          lastName: authData.lastName || data.lastName,
          photoUrl: authData.photoUrl || data.photoUrl,
          city: authData.city || data.city,
          university: authData.university || data.university,
          specialization: authData.specialization || data.specialization,
        };

        setUser(newUser);
        localStorage.setItem('currentUser', JSON.stringify(newUser));
        localStorage.setItem('userRole', 'student');

        // Nettoyage vélos cookies
        Cookies.remove('currentUser');

        console.log('✅ Inscription étudiant réussie');
      }
    } catch (error) {
      console.error('❌ Erreur inscription étudiant:', error);
      throw error;
    }
  };

  // ==========================================
  // 🔥 Register Teacher
  // ==========================================
  const registerTeacher = async (data: TeacherRegisterRequest): Promise<void> => {
    try {
      console.log('📝 Inscription enseignant:', data.email);

      const response = await AuthControllerService.registerTeacher(data);

      if (!response.data) {
        throw new Error(response.message);
      }

      const authData: AuthenticationResponse = response.data;

      if (authData.token) {
        // Auto-login après inscription
        setAuthToken(authData.token);
        setToken(authData.token);

        const newUser: User = {
          id: authData.id || '',
          email: authData.email || data.email,
          role: 'teacher',
          firstName: authData.firstName || data.firstName,
          lastName: authData.lastName || data.lastName,
          photoUrl: authData.photoUrl || data.photoUrl,
          city: authData.city || data.city,
          university: authData.university || data.university,
          grade: authData.grade || data.grade,
          subjects: authData.subjects || data.subjects,
          certification: authData.certification || data.certification,
        };

        setUser(newUser);
        localStorage.setItem('currentUser', JSON.stringify(newUser));
        localStorage.setItem('userRole', 'teacher');

        // Nettoyage vélos cookies
        Cookies.remove('currentUser');

      }
    } catch (error) {
      console.error('❌ Erreur inscription enseignant:', error);
      throw error;
    }
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!user && !!token,
    isVisitor: !user || !token,
    login,
    loginWithToken,
    logout,
    registerStudent,
    registerTeacher,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
