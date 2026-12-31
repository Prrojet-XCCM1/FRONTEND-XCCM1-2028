// src/app/layout.tsx
import type { Metadata } from 'next';
import RouteLoading from '@/components/ui/RouteLoading';
import { AuthProvider } from '@/contexts/AuthContext';
import './globals.css';
import { Suspense } from 'react';
import { Toaster } from 'react-hot-toast';
import FlottingCard from '@/components/assistantIa/FlottingCard';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';

export const metadata: Metadata = {
  title: 'XCCM - Plateforme de création de contenu pédagogique',
  description: 'Créez, organisez et partagez vos contenus pédagogiques de manière intuitive avec XCCM',
};

// Largeur réelle de l'écran : les pages s'adaptent aux téléphones (avant, une page de 1280 px était réduite)
export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

// Force le rendu dynamique pour éviter que Next.js n'essaie de 
// pré-générer des pages nécessitant des données privées au build
export const dynamic = 'force-dynamic';

import { LoadingProvider } from '@/contexts/LoadingContext';

// Applique le thème choisi (localStorage « theme », sinon le réglage du système) avant le premier affichage,
// sur toutes les pages : avant, seules les pages avec la barre du haut le faisaient, et après coup.
const scriptTheme = `try{var t=localStorage.getItem('theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTheme }} />
      </head>
      <body className="antialiased font-sans">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <div className="min-h-screen flex flex-col">
            <main className="grow">
              <LoadingProvider>
                <Suspense fallback={null}>
                  <RouteLoading />
                </Suspense>
                <AuthProvider>
                  {children}
                </AuthProvider>
                <FlottingCard />
              </LoadingProvider>
              <Toaster position="top-right" />
            </main>
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
