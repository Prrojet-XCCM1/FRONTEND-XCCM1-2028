// src/app/(main)/blog/page.tsx - MIS À JOUR
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Clock, FileText, Sparkles, Users } from 'lucide-react';
import NewsletterForm from '@/components/common/NewsletterForm';
import { useLocale, useTranslations } from 'next-intl';

// Textes des articles : blog.articles.<slug> dans messages/*.json (partagés avec la page de l'article)
const featuredPost = { slug: 'structurer-un-cours', date: '2025-11-13', readTime: 8 };

const posts = [
  { slug: 'bien-demarrer-xccm1', date: '2025-11-12', readTime: 6 },
  { slug: 'modeles-de-granules', date: '2025-11-10', readTime: 7 },
  { slug: 'collaborer-enseignants', date: '2025-11-08', readTime: 5 },
  { slug: 'checklist-publication', date: '2025-11-05', readTime: 4 },
  { slug: 'choisir-format-export', date: '2025-11-02', readTime: 6 },
  { slug: 'evaluer-comprehension', date: '2025-10-30', readTime: 7 },
];

const categories = ['guides', 'pedagogy', 'export', 'collaboration', 'methodology'] as const;

export default function BlogPage() {
  const t = useTranslations('blog');
  const locale = useLocale();
  const jour = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <main className="relative min-h-screen bg-slate-50 pt-16 dark:bg-slate-950">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-20 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-purple-500/10 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 pb-16">
        <header className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-purple-200 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-purple-700 shadow-sm dark:border-purple-500/40 dark:bg-slate-900 dark:text-purple-300">
            <Sparkles className="h-4 w-4" />
            {t('badge')}
          </div>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl dark:text-white">
            {t('title')}
          </h1>
          <p className="mt-3 text-base text-slate-600 md:text-lg dark:text-slate-300">
            {t('subtitle')}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 shadow-sm dark:bg-slate-900">
              <BookOpen className="h-4 w-4 text-purple-600 dark:text-purple-300" />
              {t('stats.articles', { count: 24 })}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 shadow-sm dark:bg-slate-900">
              <Users className="h-4 w-4 text-purple-600 dark:text-purple-300" />
              {t('stats.contributors', { count: 8 })}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 shadow-sm dark:bg-slate-900">
              <Clock className="h-4 w-4 text-purple-600 dark:text-purple-300" />
              {t('stats.updated', { date: jour('2025-11-13') })}
            </span>
          </div>
        </header>

        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-400">
            {t('keyPoints')}
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[
              { title: t('points.guides.title'), desc: t('points.guides.desc') },
              { title: t('points.examples.title'), desc: t('points.examples.desc') },
              { title: t('points.watch.title'), desc: t('points.watch.desc') },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-10 grid gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            <section className="rounded-2xl border border-purple-200 bg-gradient-to-r from-purple-50 to-white p-6 shadow-sm dark:border-purple-500/30 dark:from-purple-500/10 dark:to-slate-900">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-wide text-purple-700 dark:text-purple-300">
                <span className="rounded-full bg-white px-2.5 py-1 shadow-sm dark:bg-slate-900">
                  {t('featured')}
                </span>
                <span>{t(`articles.${featuredPost.slug}.tag`)}</span>
              </div>
              <h2 className="mt-4 text-2xl font-semibold text-slate-900 dark:text-white">
                {t(`articles.${featuredPost.slug}.title`)}
              </h2>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                {t(`articles.${featuredPost.slug}.excerpt`)}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                <span>{jour(featuredPost.date)}</span>
                <span>{t('readTime', { count: featuredPost.readTime })}</span>
                <span>{t('teamAuthor')}</span>
              </div>
              <Link
                href={`/blog/${featuredPost.slug}`}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-purple-700"
              >
                {t('readGuide')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </section>

            <section>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                  {t('latest')}
                </h2>
                <Link
                  href="/blog"
                  className="text-sm font-semibold text-purple-600 hover:text-purple-700 dark:text-purple-300"
                >
                  {t('seeAll')}
                </Link>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {posts.map((post) => (
                  <article
                    key={post.slug}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-purple-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-300">
                      <FileText className="h-3 w-3" />
                      {t(`articles.${post.slug}.tag`)}
                    </div>
                    <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
                      {t(`articles.${post.slug}.title`)}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                      {t(`articles.${post.slug}.excerpt`)}
                    </p>
                    <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>{jour(post.date)}</span>
                      <span>{t('readTime', { count: post.readTime })}</span>
                    </div>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-purple-600 hover:text-purple-700 dark:text-purple-300"
                    >
                      {t('read')}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <aside className="lg:col-span-1">
            <div className="sticky top-24 space-y-6">
              <div className="rounded-2xl border border-purple-600 bg-slate-900 p-6 text-white shadow-md">
                <h3 className="text-lg font-semibold">{t('teachers.title')}</h3>
                <p className="mt-2 text-sm text-slate-200">
                  {t('teachers.text')}
                </p>
                <Link
                  href="/resources"
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  {t('teachers.button')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-400">
                  {t('categoriesTitle')}
                </h3>
                <div className="mt-4 flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                    >
                      {t(`categories.${cat}`)}
                    </span>
                  ))}
                </div>
              </div>

              {/* Section Newsletter - CONNECTÉE À L'API */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <NewsletterForm
                  title={t('newsletter.title')}
                  description={t('newsletter.description')}
                  compact={false}
                  showPrivacyNote={true}
                  className="h-full"
                />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-400">
                  {t('recommended.title')}
                </h3>
                <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">
                  <Link
                    href="/blog/granules-exemples"
                    className="block hover:text-purple-600 dark:hover:text-purple-300 transition-colors"
                  >
                    {t('recommended.r1')}
                  </Link>
                  <Link
                    href="/blog/qualite-contenu"
                    className="block hover:text-purple-600 dark:hover:text-purple-300 transition-colors"
                  >
                    {t('recommended.r2')}
                  </Link>
                  <Link
                    href="/blog/export-pdf"
                    className="block hover:text-purple-600 dark:hover:text-purple-300 transition-colors"
                  >
                    {t('recommended.r3')}
                  </Link>
                  <Link
                    href="/blog/collaboration-etudiants"
                    className="block hover:text-purple-600 dark:hover:text-purple-300 transition-colors"
                  >
                    {t('recommended.r4')}
                  </Link>
                  <Link
                    href="/blog/accessibilite"
                    className="block hover:text-purple-600 dark:hover:text-purple-300 transition-colors"
                  >
                    {t('recommended.r5')}
                  </Link>
                </div>
              </div>

              {/* Section Statistiques */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-400">
                  {t('figures.title')}
                </h3>
                <div className="mt-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-600 dark:text-slate-300">{t('figures.readers')}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">1,200+</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-600 dark:text-slate-300">{t('figures.courses')}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">85+</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-600 dark:text-slate-300">{t('figures.granules')}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">2,400+</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-600 dark:text-slate-300">{t('figures.satisfaction')}</span>
                    <span className="font-semibold text-green-600 dark:text-green-400">94%</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Section Call-to-Action en bas */}
        <section className="mt-12 rounded-2xl border border-purple-200 bg-gradient-to-r from-purple-50 to-purple-100 p-8 text-center dark:border-purple-500/30 dark:from-purple-900/20 dark:to-purple-800/20">
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
            {t('cta.title')}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600 dark:text-slate-300">
            {t('cta.text')}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <Link
              href="/editor"
              className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-purple-700"
            >
              <Sparkles className="h-4 w-4" />
              {t('cta.editor')}
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 rounded-xl border border-purple-600 bg-white px-6 py-3 text-sm font-semibold text-purple-600 transition hover:bg-purple-50 dark:border-purple-400 dark:bg-slate-900 dark:text-purple-300 dark:hover:bg-slate-800"
            >
              <BookOpen className="h-4 w-4" />
              {t('cta.guides')}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}