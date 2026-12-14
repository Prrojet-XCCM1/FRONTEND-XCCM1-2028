'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'react-hot-toast';
import { useRouter } from '@/i18n/navigation';
import { CourseControllerService } from '@/lib/services/CourseControllerService';
import { ForumService } from '@/lib/services/ForumService';
import { getApiErrorMessage } from '@/utils/apiError';

type Element = { id: string; title: string; niveau: number };
type Contenu = { attrs?: { id?: string; title?: string }; content?: Contenu[] };

/** Parties, chapitres, notions... du cours, dans l'ordre, avec leur profondeur. Les exercices n'y sont pas. */
function elements(contenu: Contenu | undefined, niveau = 0): Element[] {
    return (contenu?.content ?? []).flatMap(e => {
        const { id = '', title } = e.attrs ?? {};
        if (!id.startsWith('noeud::') || !title) return elements(e, niveau);
        return [{ id: id.split('@')[0], title, niveau }, ...elements(e, niveau + 1)];
    });
}

interface Props {
    classId: number;
    courses: { id: number; title: string }[];
    onCancel: () => void;
}

export default function NouveauSujet({ classId, courses, onCancel }: Props) {
    const t = useTranslations('forum');
    const tc = useTranslations('common');
    const router = useRouter();
    const [titre, setTitre] = useState('');
    const [texte, setTexte] = useState('');
    const [cours, setCours] = useState<number | null>(null);
    const [plan, setPlan] = useState<Element[]>([]);
    const [element, setElement] = useState('');
    const [envoi, setEnvoi] = useState(false);

    useEffect(() => {
        if (cours === null) return;
        let actuel = true;
        CourseControllerService.getEnrichedCourse(cours)
            .then(r => { if (actuel) setPlan(elements(r.data?.content as Contenu | undefined)); })
            .catch(() => { /* le sujet peut citer le cours sans élément */ });
        return () => { actuel = false; };
    }, [cours]);

    const choisirCours = (id: number | null) => {
        setCours(id);
        setPlan([]);
        setElement('');
    };

    const envoyer = async (e: React.FormEvent) => {
        e.preventDefault();
        setEnvoi(true);
        try {
            const r = await ForumService.createTopic(classId, {
                title: titre, content: texte, courseId: cours ?? undefined, elementId: element || undefined,
            });
            router.push(`/forum/topics/${r.data!.id}`);
        } catch (error) {
            toast.error(getApiErrorMessage(error, t('sendError')));
            setEnvoi(false);
        }
    };

    const champ = 'w-full rounded-lg border border-purple-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-400';

    return (
        <form onSubmit={envoyer} className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-purple-200 dark:border-gray-700 space-y-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                {t('topicTitle')}
                <input className={`${champ} mt-1`} value={titre} onChange={e => setTitre(e.target.value)} maxLength={200} required autoFocus />
            </label>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                {t('message')}
                <textarea className={`${champ} mt-1`} rows={5} value={texte} onChange={e => setTexte(e.target.value)} maxLength={5000} required />
            </label>
            {courses.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        {t('course')}
                        <select className={`${champ} mt-1`} value={cours ?? ''} onChange={e => choisirCours(e.target.value ? Number(e.target.value) : null)}>
                            <option value="">{t('noCourse')}</option>
                            {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                        </select>
                    </label>
                    {plan.length > 0 && (
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            {t('element')}
                            <select className={`${champ} mt-1`} value={element} onChange={e => setElement(e.target.value)}>
                                <option value="">{t('wholeCourse')}</option>
                                {plan.map(n => <option key={n.id} value={n.id}>{'  '.repeat(n.niveau) + n.title}</option>)}
                            </select>
                        </label>
                    )}
                </div>
            )}
            <div className="flex justify-end gap-3">
                <button type="button" onClick={onCancel} className="px-4 py-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700">
                    {tc('cancel')}
                </button>
                <button
                    type="submit"
                    disabled={envoi || !titre.trim() || !texte.trim()}
                    className="px-5 py-2 rounded-lg bg-purple-600 text-white font-semibold hover:bg-purple-700 disabled:opacity-50"
                >
                    {t('publish')}
                </button>
            </div>
        </form>
    );
}
