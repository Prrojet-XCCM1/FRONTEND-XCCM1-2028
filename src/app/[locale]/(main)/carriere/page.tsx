'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Briefcase, ChevronRight, Sparkles, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslations } from 'next-intl';

// Textes : pages.careers dans messages/*.json
const openings = ['o1', 'o2', 'o3'] as const;
const benefits = ['b1', 'b2', 'b3'] as const;
const process = ['p1', 'p2', 'p3', 'p4'] as const;

export default function CareersPage() {
  const t = useTranslations('pages.careers');
  const [sent, setSent] = useState(false);

  const handleSubmit = () => {
    setSent(true);
  };

  return (
    <main className="min-h-screen bg-slate-50 pt-16 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 pb-16">
        <header className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-purple-200 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-purple-700 shadow-sm dark:border-purple-500/40 dark:bg-slate-900 dark:text-purple-300">
            <Briefcase className="h-4 w-4" />
            {t('badge')}
          </div>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl dark:text-white">
            {t('title')}
          </h1>
          <p className="mt-3 text-base text-slate-600 md:text-lg dark:text-slate-300">
            {t('subtitle')}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="#candidature"
              className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700"
            >
              {t('applyNow')}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/partenaires"
              className="inline-flex items-center gap-2 rounded-xl border border-purple-600 px-5 py-2.5 text-sm font-semibold text-purple-700 transition hover:bg-purple-50 dark:text-purple-300 dark:hover:bg-purple-500/10"
            >
              {t('discover')}
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </header>

        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-400">
            {t('keyPoints')}
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {benefits.map((item) => (
              <div
                key={item}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{t(`benefits.${item}.title`)}</p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{t(`benefits.${item}.desc`)}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-10 grid gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                {t('openingsTitle')}
              </h2>
              <div className="mt-4 space-y-4">
                {openings.map((role) => (
                  <div
                    key={role}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {t(`openings.${role}.title`)}
                        </p>
                        <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-300">
                          {t(`openings.${role}.team`)}
                        </p>
                      </div>
                      <span className="rounded-full border border-purple-200 bg-white px-3 py-1 text-xs font-semibold text-purple-700 dark:border-purple-500/40 dark:bg-slate-900 dark:text-purple-300">
                        {t(`openings.${role}.type`)}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{t(`openings.${role}.summary`)}</p>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>{t(`openings.${role}.location`)}</span>
                      <Link
                        href="#candidature"
                        className="inline-flex items-center gap-1 text-sm font-semibold text-purple-600 hover:text-purple-700 dark:text-purple-300"
                      >
                        {t('apply')}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                {t('daily.title')}
              </h2>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                {t('daily.text')}
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {[
                  { src: '/images/open.jpg', alt: t('daily.i1.alt'), label: t('daily.i1.label') },
                  { src: '/images/prof.jpeg', alt: t('daily.i2.alt'), label: t('daily.i2.label') },
                  { src: '/images/ima20.jpeg', alt: t('daily.i3.alt'), label: t('daily.i3.label') },
                ].map((image) => (
                  <div
                    key={image.src}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="relative h-40 w-full">
                      <Image src={image.src} alt={image.alt} fill className="object-cover" />
                    </div>
                    <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                      {image.label}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                {t('processTitle')}
              </h2>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {process.map((step, index) => (
                  <div
                    key={step}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-600 text-xs font-semibold text-white">
                      {index + 1}
                    </span>
                    {t(`process.${step}`)}
                  </div>
                ))}
              </div>
            </section>

            <section
              id="candidature"
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                {t('form.title')}
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {t('form.text')}
              </p>
              <form
                className="mt-4 grid gap-4"
                action="mailto:xccm-enspy@gmail.com"
                method="post"
                encType="text/plain"
                onSubmit={handleSubmit}
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <input
                    type="text"
                    name="fullname"
                    placeholder={t('form.name')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm focus:border-purple-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  />
                  <input
                    type="email"
                    name="email"
                    placeholder={t('form.email')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm focus:border-purple-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <input
                    type="text"
                    name="role"
                    placeholder={t('form.role')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm focus:border-purple-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  />
                  <input
                    type="text"
                    name="location"
                    placeholder={t('form.location')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm focus:border-purple-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  />
                </div>
                <textarea
                  name="message"
                  rows={4}
                  placeholder={t('form.message')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm focus:border-purple-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-purple-700"
                >
                  {t('form.submit')}
                  <ArrowRight className="h-4 w-4" />
                </button>
                {sent ? (
                  <p className="text-sm font-medium text-emerald-600 dark:text-emerald-300">
                    {t('form.sent')}
                  </p>
                ) : null}
              </form>
            </section>
          </div>

          <aside className="lg:col-span-1">
            <div className="sticky top-24 space-y-6">
              <div className="rounded-2xl border border-purple-600 bg-slate-900 p-6 text-white shadow-md">
                <div className="flex items-center gap-3">
                  <Sparkles className="h-5 w-5" />
                  <p className="text-sm font-semibold uppercase tracking-wide">{t('aside.team')}</p>
                </div>
                <p className="mt-3 text-sm text-slate-200">
                  {t('aside.teamText')}
                </p>
                <Link
                  href="/support"
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  {t('aside.talk')}
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-400">
                  {t('aside.profiles')}
                </h3>
                <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">
                  {[t('aside.profile1'), t('aside.profile2'), t('aside.profile3')].map((item) => (
                    <div key={item} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-purple-600 dark:bg-purple-300" />
                      {item}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-400">
                  {t('aside.culture')}
                </h3>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                  {t('aside.cultureText')}
                </p>
                <Link
                  href="/about"
                  className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-purple-500 dark:border-slate-800 dark:text-slate-200"
                >
                  {t('aside.more')}
                  <ChevronRight className="h-4 w-4 text-purple-600 dark:text-purple-300" />
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
