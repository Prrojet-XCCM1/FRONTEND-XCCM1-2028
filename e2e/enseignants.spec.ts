import { expect, test, type BrowserContext, type Page } from '@playwright/test';

/**
 * Annuaire des enseignants (/enseignants) et profil (/teacher/[id]).
 * Les réponses du backend sont simulées : ce scénario n'a besoin que du frontend (E2E_URL), pas du backend.
 */

const enBase64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const JETON = `${enBase64({ alg: 'HS256' })}.${enBase64({
  sub: 'etudiant@xccm1.test', email: 'etudiant@xccm1.test', role: 'STUDENT', id: 's1',
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.signature`;

const ENSEIGNANTS = [
  { id: 't1', firstName: 'Aïcha', lastName: 'Ngono', city: 'Yaoundé', university: 'ENSPY', grade: 'Maître de conférences',
    subjects: ['Informatique', 'Bases de données', 'Réseaux', 'Sécurité'], active: true, verified: true },
  { id: 't2', firstName: 'Jean-Pierre', lastName: 'Mbarga', city: 'Douala', university: 'Université de Douala',
    subjects: ['Mathématiques'], active: true },
  { id: 't3', firstName: 'Paul', lastName: 'Essomba', city: 'Bafoussam', university: 'ENSPY', subjects: ['Informatique'], active: true },
  { id: 't4', firstName: 'Clarisse', lastName: 'Abena', city: 'douala', university: 'Université de Douala',
    subjects: ['Chimie', 'mathématiques'], active: true },
  { id: 't5', firstName: 'Compte', lastName: 'Désactivé', city: 'Yaoundé', subjects: ['Informatique'], active: false },
];
const COURS = [{ id: 11, title: 'Réseaux TCP/IP', category: 'Informatique', status: 'PUBLISHED', author: { id: 't1' } }];

type Mode = 'ok' | 'panne' | 'non-connecte';

async function simulerBackend(contexte: BrowserContext, mode: Mode = 'ok') {
  const json = (status: number, body: unknown) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await contexte.route(/\/api\/users\/teachers(\/[^/?]+)?(\?.*)?$/, (route) => {
    if (mode === 'non-connecte') return route.fulfill(json(401, { message: 'Unauthorized' }));
    if (mode === 'panne') return route.fulfill(json(500, { message: 'erreur' }));
    const id = new URL(route.request().url()).pathname.split('/teachers/')[1];
    if (!id) return route.fulfill(json(200, { success: true, data: ENSEIGNANTS }));
    const enseignant = ENSEIGNANTS.find((e) => e.id === id);
    return route.fulfill(enseignant ? json(200, { success: true, data: enseignant }) : json(404, { success: false }));
  });
  await contexte.route(/\/courses\/[^/]+\/status\/PUBLISHED/, (route) => {
    const auteur = new URL(route.request().url()).pathname.split('/')[2];
    return route.fulfill(json(200, { success: true, data: COURS.filter((c) => c.author.id === auteur) }));
  });
  await contexte.route(/\/api\/classes(\?.*)?$/, (route) => route.fulfill(json(200, { success: true, data: [] })));
}

async function connecter(contexte: BrowserContext, url: string) {
  await contexte.addCookies([{ name: 'authToken', value: JETON, url }]);
  await contexte.addInitScript((jeton) => {
    localStorage.setItem('authToken', jeton);
    localStorage.setItem('currentUser', JSON.stringify({ id: 's1', email: 'etudiant@xccm1.test', firstName: 'Sara', lastName: 'Test', role: 'student' }));
    localStorage.setItem('userRole', 'student');
  }, JETON);
}

async function ouvrir(page: Page, chemin: string) {
  await page.goto(chemin);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test.describe('Annuaire des enseignants', () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await connecter(context, baseURL ?? 'http://localhost:3000');
    await simulerBackend(context);
  });

  test('liste les enseignants actifs, triés par nom', async ({ page }) => {
    await ouvrir(page, '/fr/enseignants');
    await expect(page.getByText('4 enseignants')).toBeVisible();
    await expect(page.getByText('Désactivé')).toHaveCount(0);
    const noms = await page.locator('main li h2').allInnerTexts();
    expect(noms.map((n) => n.trim())).toEqual(['Clarisse Abena', 'Paul Essomba', 'Jean-Pierre Mbarga', 'Aïcha Ngono']);
    await expect(page.locator('nav a[href$="/enseignants"]').first()).toBeVisible();
  });

  test('cherche sans tenir compte des accents ni de la casse, et garde la recherche dans l\'adresse', async ({ page }) => {
    await ouvrir(page, '/fr/enseignants');
    await page.getByRole('searchbox').fill('INFO yaounde');
    await expect(page.getByText('1 résultat sur 4')).toBeVisible();
    await expect(page.getByText('Aïcha Ngono')).toBeVisible();
    await expect(page).toHaveURL(/q=INFO\+yaounde/);
  });

  test('filtre par matière, sans doublon de casse dans la liste', async ({ page }) => {
    await ouvrir(page, '/fr/enseignants');
    await expect(page.getByText('4 enseignants')).toBeVisible();
    const matieres = await page.locator('#teacher-filter-subject option').allInnerTexts();
    expect(matieres.filter((m) => m.toLowerCase() === 'mathématiques')).toEqual(['Mathématiques']);
    await page.selectOption('#teacher-filter-subject', 'Mathématiques');
    await expect(page.getByText('2 résultats sur 4')).toBeVisible();
    await page.getByRole('button', { name: 'Effacer la recherche' }).first().click();
    await expect(page.getByText('4 enseignants')).toBeVisible();
  });

  test('relit les filtres depuis l\'adresse et signale l\'absence de résultat', async ({ page }) => {
    await ouvrir(page, '/fr/enseignants?ville=Douala&q=astrophysique');
    await expect(page.locator('#teacher-filter-city')).toHaveValue('Douala');
    await expect(page.getByText('Aucun enseignant ne correspond')).toBeVisible();
  });

  test('ouvre le profil, affiche ses cours et ramène à l\'annuaire filtré par une matière', async ({ page }) => {
    await ouvrir(page, '/fr/enseignants');
    await page.getByText('Aïcha Ngono').click();
    await expect(page).toHaveURL(/\/teacher\/t1$/);
    await expect(page.getByText('Réseaux TCP/IP')).toBeVisible();
    await expect(page.getByText('AN', { exact: true }).filter({ visible: true })).toBeVisible();
    await page.getByRole('link', { name: 'Réseaux', exact: true }).click();
    await expect(page).toHaveURL(/matiere=R%C3%A9seaux/);
    await expect(page.locator('#teacher-filter-subject')).toHaveValue('Réseaux');
  });

  test('un profil inconnu propose de revenir à l\'annuaire', async ({ page }) => {
    await page.goto('/fr/teacher/inconnu');
    await expect(page.getByText('Enseignant non trouvé')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tous les enseignants' })).toBeVisible();
  });
});

test('annuaire : serveur en panne, message clair et bouton Réessayer', async ({ context, page, baseURL }) => {
  await connecter(context, baseURL ?? 'http://localhost:3000');
  await simulerBackend(context, 'panne');
  await ouvrir(page, '/fr/enseignants');
  await expect(page.getByText('Impossible de charger les enseignants')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();
});

test('annuaire : un visiteur est invité à se connecter', async ({ context, page }) => {
  await simulerBackend(context, 'non-connecte');
  await ouvrir(page, '/fr/enseignants');
  await expect(page.getByText('Connexion requise')).toBeVisible();
});
