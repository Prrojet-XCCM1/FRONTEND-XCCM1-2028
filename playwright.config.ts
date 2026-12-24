import { defineConfig } from '@playwright/test';

/**
 * Scénarios de bout en bout (e2e/), lancés sur le poste contre un site qui tourne déjà : frontend, backend en mode
 * Couchbase, service LLM avec sa clé Groq. Voir « Scénarios de bout en bout » dans le README.
 *
 * E2E_URL      adresse du frontend (défaut http://localhost:3000)
 * E2E_API      adresse du backend (défaut http://localhost:8080)
 * E2E_CHROME   chemin d'un Chrome déjà installé, à la place du Chromium de Playwright
 */
export default defineConfig({
  testDir: './e2e',
  // Un parcours complet, avec une vraie réponse de Groq : plusieurs minutes, surtout au premier lancement de next dev
  timeout: 10 * 60 * 1000,
  expect: { timeout: 30 * 1000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_URL ?? 'http://localhost:3000',
    viewport: { width: 1440, height: 900 },
    locale: 'fr-FR',
    navigationTimeout: 3 * 60 * 1000,
    actionTimeout: 60 * 1000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: process.env.E2E_CHROME ? { executablePath: process.env.E2E_CHROME } : {},
  },
});
