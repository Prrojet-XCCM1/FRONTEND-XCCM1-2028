// hooks/useCourses.ts
'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { CourseControllerService } from '@/lib';
import { CatalogueService, type CatalogueQuery } from '@/lib/services/CatalogueService';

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
 * avec leur contenu.
 */
export function useCourses(catalogue?: CatalogueQuery): UseCoursesReturn {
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
                ? 'Impossible de charger la bibliotheque. Verifiez votre connexion internet ou reessayez plus tard.'
                : (err instanceof Error ? err.message : 'Impossible de charger les cours depuis le serveur.'));
            setCourses([]);
            setTotal(0);
        } finally {
            setLoading(false);
        }
    }, [cleCatalogue]); // Pas de dépendance sur isLiked → stable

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

export function useCourse(courseId: number) {
    const [course, setCourse] = useState<Course | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const { isAuthenticated, loading: authLoading } = useAuth();
    const {
        toggleLike: globalToggleLike,
        incrementDownload: globalIncrementDownload,
    } = useCourses();

    useEffect(() => {
        if (authLoading) return;
        if (!isAuthenticated) {
            setLoading(false);
            return;
        }

        const loadCourse = async () => {
            try {
                setLoading(true);
                setError(null);

                const enrichedResponse: any = await CourseControllerService.getEnrichedCourse(courseId);
                const allResponse: any = await CourseControllerService.getAllCourses();
                const liked = await CourseControllerService.getLikedCourses().catch(() => null);

                if (enrichedResponse && enrichedResponse.success && enrichedResponse.data) {
                    const enrichedData = enrichedResponse.data;
                    const fullCourse = allResponse?.data?.find((c: any) => String(c.id) === String(courseId));

                    setCourse({
                        ...enrichedData,
                        content: fullCourse?.content || enrichedData.content,
                        viewCount: fullCourse?.viewCount ?? enrichedData.viewCount ?? 0,
                        likeCount: fullCourse?.likeCount ?? enrichedData.likeCount ?? 0,
                        downloadCount: fullCourse?.downloadCount ?? enrichedData.downloadCount ?? 0,
                        isLiked: liked?.data?.includes(Number(courseId)) ?? false,
                    } as Course);
                }
            } catch (err) {
                console.error(`❌ Erreur chargement cours ${courseId}:`, err);
                setError(err instanceof Error ? err.message : 'Impossible de charger le cours');
            } finally {
                setLoading(false);
            }
        };

        const incrementView = async () => {
            try {
                // Le serveur ne compte qu'une vue par personne : on affiche son total
                const viewCount = (await CourseControllerService.incrementViewCount(courseId))?.data?.viewCount;
                setCourse(prev => prev && viewCount !== undefined ? { ...prev, viewCount } : prev);
            } catch (err) {
                console.error(`❌ Erreur vue cours ${courseId}:`, err);
            }
        };

        if (courseId) {
            loadCourse();
            incrementView();
        }
    }, [courseId, authLoading, isAuthenticated]);

    const toggleLike = async (id: number) => {
        const currentlyLiked = course?.isLiked;
        // Optimistic update local
        setCourse(prev => prev && String(prev.id) === String(id)
            ? {
                ...prev,
                likeCount: currentlyLiked ? Math.max(0, (prev.likeCount || 0) - 1) : (prev.likeCount || 0) + 1,
                isLiked: !currentlyLiked,
            }
            : prev
        );
        try {
            await globalToggleLike(id);
        } catch (err) {
            // Rollback
            setCourse(prev => prev && String(prev.id) === String(id)
                ? {
                    ...prev,
                    likeCount: currentlyLiked ? (prev.likeCount || 0) + 1 : Math.max(0, (prev.likeCount || 0) - 1),
                    isLiked: currentlyLiked,
                }
                : prev
            );
        }
    };

    const incrementDownload = async (id: number) => {
        try {
            setCourse(prev => prev && String(prev.id) === String(id)
                ? { ...prev, downloadCount: (prev.downloadCount || 0) + 1 }
                : prev
            );
            await globalIncrementDownload(id);
        } catch (err) {
            console.error('Error incrementing download:', err);
        }
    };

    return {
        course,
        loading: loading || authLoading,
        error,
        toggleLike,
        incrementDownload,
    };
}
