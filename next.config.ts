import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  output: 'standalone',
  // Images rangées par le backend dans son stockage de fichiers : les documents ne gardent que « /fichiers/... »
  // (ou « /uploads/... » pour celles d'avant l'étape 5)
  async rewrites() {
    const api = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';
    return [
      { source: '/fichiers/:chemin*', destination: `${api}/fichiers/:chemin*` },
      { source: '/uploads/:chemin*', destination: `${api}/uploads/:chemin*` },
    ];
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  images: {
    unoptimized: true,
    // Adresses Cloudinary enregistrées avant l'étape 5 : toujours affichées
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
    ],
  },
};

export default withNextIntl(nextConfig);
