// hooks/useCourses.ts
'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslations } from 'next-intl';
import { CourseControllerService } from '@/lib';
import { CatalogueService, type CatalogueQuery } from '@/lib/services/CatalogueService';
import { CourseTreeService } from '@/lib/services/CourseTreeService';
import { ApiError } from '@/lib/core/ApiError';
import type { CourseData } from '@/types/course';
import { arbreVersCourseData, transformTiptapToCourseData } from '@/utils/courseTransformer';

export interface Course {
    image: any;
    id: number;
    title: string;
    category: string;
    description?: string;
    status: string;
    createdAt: string;
    author?: {
        id: string;
        name: string;
        email: string;
        university?: string;
        photoUrl?: string;
        image?: string;
        designation?: string;
    };
    content?: string;
    coverImage?: string | null;
    photoUrl?: string | null;
    viewCount?: number;
    likeCount?: number;
    downloadCount?: number;
    followersCount?: number;
    isLiked?: boolean;
}

interface UseCoursesReturn {
    courses: Course[];
    /** Avec un catalogue : le nombre de cours trouvés en tout, toutes pages comprises. Sinon : courses.length. */
    total: number;
    loading: boolean;
    error: string | null;
    fetchAllCourses: () => Promise<void>;
    fetchCourse: (courseId: number) => Promise<Course | null>;
    refetch: () => Promise<void>;
    incrementView: (courseId: number) => Promise<void>;
    toggleLike: (courseId: number) => Promise<void>;
    incrementLike: (courseId: number) => Promise<void>;
    decrementLike: (courseId: number) => Promise<void>;
    incrementDownload: (courseId: number) => Promise<void>;
    isLiked: (courseId: number) => boolean;
}

/**
 * @param catalogue une page du catalogue (recherche et pages faites par le serveur). Sans : tous les cours publiés,
 * sans leur texte.
 */
export function useCourses(catalogue?: CatalogueQuery): UseCoursesReturn {
    const t = useTranslations('courseLoading');
    const [courses, setCourses] = useState<Course[]>([]);
    const [total, setTotal] = useState<number>(0);
    // Une clé stable : un nouvel objet à chaque rendu ne doit pas relancer la requête
    const cleCatalogue = catalogue ? JSON.stringify(catalogue) : null;
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const { isAuthenticated, loading: authLoading, user } = useAuth();
    const [localLikes, setLocalLikes] = useState<Set<number>>(new Set());

    // Ref pour éviter de re-créer fetchAllCourses à chaque changement de like
    const localLikesRef = useRef<Set<number>>(new Set());

    // Les « j'aime » sont ceux du compte connecté, gardés par le serveur
    useEffect(() => {
        if (authLoading) return;
        if (!isAuthenticated) {
            setLocalLikes(new Set());
            return;
        }
        let annule = false;
        CourseControllerService.getLikedCourses()
            .then(response => {
                if (!annule) setLocalLikes(new Set(response?.data ?? []));
            })
            .catch(err => console.error('Erreur lors du chargement des likes:', err));
        return () => { annule = true; };
    }, [authLoading, isAuthenticated, user?.id]);

    // Synchroniser le ref ET mettre à jour isLiked sur les courses sans re-fetch
    useEffect(() => {
        localLikesRef.current = localLikes;
        setCourses(prev => prev.map(course => ({
            ...course,
            isLiked: localLikes.has(course.id),
        })));
    }, [localLikes]);

    const isLiked = useCallback((courseId: number): boolean => {
        return localLikesRef.current.has(courseId);
    }, []);

    // fetchAllCourses ne dépend plus de isLiked → pas de re-fetch sur like
    const fetchAllCourses = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            let coursesData: Course[] = [];
            let nombre = 0;
            if (cleCatalogue) {
                const query = JSON.parse(cleCatalogue) as CatalogueQuery;
                // Aucun favori : rien à demander (sans ids, le serveur rendrait tout le catalogue)
                if (!query.ids || query.ids.length > 0) {
                    const response = await CatalogueService.search(query);
                    coursesData = (response?.data?.items ?? []) as unknown as Course[];
                    nombre = response?.data?.total ?? 0;
                }
            } else {
                const response: any = await CourseControllerService.getAllCourses();
                if (response && response.success && Array.isArray(response.data)) {
                    coursesData = response.data as Course[];
                    nombre = coursesData.length;
                }
            }
            setCourses(coursesData.map(course => ({
                ...course,
                isLiked: localLikesRef.current.has(course.id),
            })));
            setTotal(nombre);
        } catch (err) {
            console.error('❌ Erreur lors du chargement des cours:', err);
            const isNetworkError = err instanceof TypeError || (err instanceof Error && /fetch|network|failed/i.test(err.message));
            setError(isNetworkError
                ? t('libraryNetwork')
                : (err instanceof Error ? err.message : t('coursesError')));
            setCourses([]);
            setTotal(0);
        } finally {
            setLoading(false);
        }
    }, [cleCatalogue, t]); // Pas de dépendance sur isLiked → stable

    const incrementLike = useCallback(async (courseId: number) => {
        if (localLikesRef.current.has(courseId)) return;

        // Optimistic update
        setLocalLikes(prev => { const s = new Set(prev); s.add(courseId); return s; });
        setCourses(prev => prev.map(c =>
            c.id === courseId ? { ...c, likeCount: (c.likeCount || 0) + 1, isLiked: true } : c
        ));

        try {
            const response = await CourseControllerService.incrementLikeCount(courseId);
            if (response?.data?.likeCount !== undefined) {
                setCourses(prev => prev.map(c =>
                    c.id === courseId ? { ...c, likeCount: response.data!.likeCount! } : c
                ));
            }
        } catch (err) {
            // Rollback
            setLocalLikes(prev => { const s = new Set(prev); s.delete(courseId); return s; });
            setCourses(prev => prev.map(c =>
                c.id === courseId ? { ...c, likeCount: Math.max(0, (c.likeCount || 0) - 1), isLiked: false } : c
            ));
            throw err;
        }
    }, []);

    const decrementLike = useCallback(async (courseId: number) => {
        // Optimistic update
        setLocalLikes(prev => { const s = new Set(prev); s.delete(courseId); return s; });
        setCourses(prev => prev.map(c =>
            c.id === courseId ? { ...c, likeCount: Math.max(0, (c.likeCount || 0) - 1), isLiked: false } : c
        ));

        try {
            const response = await CourseControllerService.decrementLikeCount(courseId);
            if (response?.data?.likeCount !== undefined) {
                setCourses(prev => prev.map(c =>
                    c.id === courseId ? { ...c, likeCount: response.data!.likeCount! } : c
                ));
            }
        } catch (err) {
            // Rollback
            setLocalLikes(prev => { const s = new Set(prev); s.add(courseId); return s; });
            setCourses(prev => prev.map(c =>
                c.id === courseId ? { ...c, likeCount: (c.likeCount || 0) + 1, isLiked: true } : c
            ));
        }
    }, []);

    /**
     * Toggle like/unlike — détermine l'action correcte selon l'état actuel
     */
    const toggleLike = useCallback(async (courseId: number) => {
        const currentlyLiked = localLikesRef.current.has(courseId);
        if (currentlyLiked) {
            await decrementLike(courseId);
        } else {
            await incrementLike(courseId);
        }
    }, [decrementLike, incrementLike]);

    const fetchCourse = useCallback(async (courseId: number): Promise<Course | null> => {
        try {
            const response: any = await CourseControllerService.getEnrichedCourse(courseId);
            if (response && response.success && response.data) {
                return {
                    ...response.data as Course,
                    isLiked: localLikesRef.current.has(courseId),
                };
            }
            return null;
        } catch (err) {
            console.error(`❌ Erreur chargement cours ${courseId}:`, err);
            throw err;
        }
    }, []);

    const incrementView = useCallback(async (courseId: number) => {
        try {
            // Le serveur ne compte qu'une vue par personne : on affiche son total
            const viewCount = (await CourseControllerService.incrementViewCount(courseId))?.data?.viewCount;
            if (viewCount === undefined) return;
            setCourses(prev => prev.map(course => course.id === courseId ? { ...course, viewCount } : course));
        } catch (err) {
            console.error(`❌ Erreur vue cours ${courseId}:`, err);
        }
    }, []);

    const incrementDownload = useCallback(async (courseId: number) => {
        try {
            setCourses(prev => prev.map(course =>
                course.id === courseId
                    ? { ...course, downloadCount: (course.downloadCount || 0) + 1 }
                    : course
            ));
            await CourseControllerService.incrementDownloadCount(courseId);
        } catch (err) {
            console.error(`❌ Erreur download cours ${courseId}:`, err);
            throw err;
        }
    }, []);

    const refetch = useCallback(async () => {
        await fetchAllCourses();
    }, [fetchAllCourses]);

    useEffect(() => {
        fetchAllCourses();
    }, [fetchAllCourses]);

    return {
        courses,
        total,
        loading,
        error,
        fetchAllCourses,
        fetchCourse,
        refetch,
        incrementView,
        toggleLike,
        incrementLike,
        decrementLike,
        incrementDownload,
        isLiked,
    };
}

/**
 * Le texte du cours à lire : sa version publiée, ou son brouillon s'il n'est pas publié et qu'on le modifie. Sans
 * l'arbre (serveur PostgreSQL : réponse 501), le cours entier, comme avant.
 */
async function lireTexte(courseId: number, meta: Course): Promise<CourseData> {
    try {
        let arbre = (await CourseTreeService.tree(courseId, true)).data;
        if (arbre && arbre.status !== 'PUBLISHED') {
            arbre = (await CourseTreeService.tree(courseId)).data ?? arbre;
        }
        if (!arbre) throw new CoursIntrouvable();
        return arbreVersCourseData(arbre, meta);
    } catch (err) {
        if (err instanceof ApiError && err.status === 501) {
            const complet = await CourseControllerService.getEnrichedCourse(courseId);
            return transformTiptapToCourseData({ ...meta, content: complet?.data?.content });
        }
        throw err;
    }
}

/** Le serveur n'a rendu aucun texte pour ce cours. */
class CoursIntrouvable extends Error {}

/** Un cours à lire : ses compteurs et son auteur (course), et son texte prêt pour le lecteur (courseData). */
export function useCourse(courseId: number) {
    const t = useTranslations('courseLoading');
    const [course, setCourse] = useState<Course | null>(null);
    const [courseData, setCourseData] = useState<CourseData | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const { isAuthenticated, loading: authLoading } = useAuth();

    useEffect(() => {
        if (authLoading) return;
        if (!isAuthenticated) {
            setLoading(false);
            return;
        }
        let annule = false;
        /** Le total des vues rendu par le serveur, s'il arrive avant le cours. */
        let vues: number | undefined;

        const loadCourse = async () => {
            try {
                setLoading(true);
                setError(null);
                const [enriched, liked] = await Promise.all([
                    CourseControllerService.getEnrichedCourse(courseId, false),
                    CourseControllerService.getLikedCourses().catch(() => null),
                ]);
                if (!enriched?.success || !enriched.data) return;
                const meta = { ...enriched.data, isLiked: liked?.data?.includes(courseId) ?? false } as unknown as Course;
                const texte = await lireTexte(courseId, meta);
                if (annule) return;
                setCourse({ ...meta, viewCount: vues ?? meta.viewCount });
                setCourseData({ ...texte, viewCount: vues ?? texte.viewCount });
            } catch (err) {
                console.error(`❌ Erreur chargement cours ${courseId}:`, err);
                if (!annule) setError(err instanceof CoursIntrouvable ? t('notFound') : err instanceof Error ? err.message : t('courseError'));
            } finally {
                if (!annule) setLoading(false);
            }
        };

        const incrementView = async () => {
            try {
                // Le serveur ne compte qu'une vue par personne : on affiche son total
                const viewCount = (await CourseControllerService.incrementViewCount(courseId))?.data?.viewCount;
                if (annule || viewCount === undefined) return;
                vues = viewCount;
                setCourse(prev => prev ? { ...prev, viewCount } : prev);
                setCourseData(prev => prev ? { ...prev, viewCount } : prev);
            } catch (err) {
                console.error(`❌ Erreur vue cours ${courseId}:`, err);
            }
        };

        if (courseId) {
            loadCourse();
            incrementView();
        }
        return () => { annule = true; };
    }, [courseId, authLoading, isAuthenticated, t]);

    /** Le compteur affiché est celui que rend le serveur ; en cas d'erreur, l'appelant remet son affichage. */
    const toggleLike = async (id: number) => {
        const aimait = !!course?.isLiked;
        const reponse = aimait
            ? await CourseControllerService.decrementLikeCount(id)
            : await CourseControllerService.incrementLikeCount(id);
        const likeCount = reponse?.data?.likeCount;
        setCourse(prev => prev ? { ...prev, isLiked: !aimait, likeCount: likeCount ?? prev.likeCount } : prev);
    };

    const incrementDownload = async (id: number) => {
        try {
            const downloadCount = (await CourseControllerService.incrementDownloadCount(id))?.data?.downloadCount;
            setCourse(prev => prev ? { ...prev, downloadCount: downloadCount ?? (prev.downloadCount || 0) + 1 } : prev);
        } catch (err) {
            console.error('Error incrementing download:', err);
        }
    };

    return {
        course,
        courseData,
        loading: loading || authLoading,
        error,
        toggleLike,
        incrementDownload,
    };
}
