import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Clock, FileText } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

// Textes : blog.articles.<slug> dans messages/*.json (partagés avec la liste du blog)
const articles = [
  { slug: 'structurer-un-cours', date: '2025-11-13', readTime: 8 },
  { slug: 'bien-demarrer-xccm1', date: '2025-11-12', readTime: 6 },
  { slug: 'modeles-de-granules', date: '2025-11-10', readTime: 7 },
  { slug: 'collaborer-enseignants', date: '2025-11-08', readTime: 5 },
  { slug: 'checklist-publication', date: '2025-11-05', readTime: 4 },
  { slug: 'choisir-format-export', date: '2025-11-02', readTime: 6 },
  { slug: 'evaluer-comprehension', date: '2025-10-30', readTime: 7 },
];
const SECTIONS = ['s1', 's2', 's3'] as const;

function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug);
}

// ✅ Make the component async and await params
export default async function BlogArticlePage({
  params
}: {
  params: Promise<{ slug: string }>
}) {
  // ✅ Await the params promise
  const { slug } = await params;
  const article = getArticle(slug);

  if (!article) {
    notFound();
  }
  const t = await getTranslations('blog');
  const locale = await getLocale();
  const a = (cle: string) => t(`articles.${article.slug}.${cle}`);

  return (
    <main className="min-h-screen bg-slate-50 pt-16 dark:bg-slate-950">
      <div className="mx-auto max-w-4xl px-4 pb-16">
        <Link
          href="/blog"
          className="inline-flex items-center gap-2 text-sm font-semibold text-purple-600 hover:text-purple-700 dark:text-purple-300"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </Link>

        <header className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-300">
            <FileText className="h-3 w-3" />
            {a('tag')}
          </div>
          <h1 className="mt-3 text-3xl font-semibold text-slate-900 dark:text-white">
            {a('title')}
          </h1>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{a('excerpt')}</p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {new Date(article.date).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {t('readTime', { count: article.readTime })}
            </span>
          </div>
        </header>

        <div className="mt-8 space-y-6">
          {SECTIONS.map((section) => (
            <section
              key={section}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                {a(`${section}.title`)}
              </h2>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{a(`${section}.body`)}</p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}