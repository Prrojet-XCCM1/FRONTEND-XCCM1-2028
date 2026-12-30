import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * Le chatbot voit ce que la personne a sous les yeux : le passage du cours dans le lecteur, la partie du plan où se
 * trouve le curseur dans l'éditeur. Il n'est pas appelé : la page croit lui parler, et le scénario lit ce qu'elle
 * envoie. Aucune réponse de modèle, donc ni chatbot ni clé OpenRouter.
 *
 * Il faut le backend sur le jeu de démarrage (couchbase/seed) : le cours « Introduction à Python » (cours::1),
 * publié, de l'enseignant du jeu. Mot de passe dans E2E_MOT_DE_PASSE, comme pour parcours.spec.ts.
 */

const MOT_DE_PASSE = process.env.E2E_MOT_DE_PASSE ?? '';
const ENSEIGNANT = process.env.E2E_ENSEIGNANT ?? 'enseignant@xccm1.test';
const ETUDIANT = process.env.E2E_ETUDIANT ?? 'etudiant@xccm1.test';
const COURS = 1;
const TITRE = 'Introduction à Python';

type Envoi = {
  question: string;
  user_role: string;
  page?: string;
  discipline?: string;
  course?: { title: string; location: string; text: string; editing?: boolean };
};

const attendre = (condition: () => Promise<boolean>, message: string, timeout = 60_000) =>
  expect.poll(() => condition().catch(() => false), { message, timeout, intervals: [250, 500, 1000] }).toBe(true);

/** Une page dont les questions au chatbot sont gardées dans `envois`, avec une réponse toute faite. */
async function nouvellePage(browser: Browser, envois: Envoi[]) {
  const g = await (await browser.newContext()).newPage();
  g.on('pageerror', (e) => console.log('erreur de la page :', e.message.slice(0, 200)));
  await g.route('**/api/chat', async (route) => {
    envois.push(route.request().postDataJSON());
    await route.fulfill({ json: { answer: 'Réponse simulée.', agent_type: 'assistant', conversation_id: null } });
  });
  return g;
}

async function connecter(g: Page, email: string) {
  await g.goto('/fr/login');
  await g.locator('input[type=email]').fill(email);
  await g.locator('input[type=password]').fill(MOT_DE_PASSE);
  await g.getByRole('button', { name: /connecter|connexion/i }).last().click();
  await g.waitForURL((url) => !url.pathname.includes('login'), { timeout: 60_000 });
}

/** Ouvre la fenêtre du chatbot (le bouton rond au robot). Il sautille sans arrêt : un clic direct, sans attendre. */
async function ouvrirChatbot(g: Page) {
  await g.locator('button:has(svg.lucide-bot)').first().dispatchEvent('click');
  await expect(g.getByPlaceholder('Posez votre question ici...')).toBeVisible();
}

/** Pose une question et rend ce que la page a envoyé au chatbot. */
async function demander(g: Page, envois: Envoi[], question: string): Promise<Envoi> {
  const avant = envois.length;
  const saisie = g.getByPlaceholder('Posez votre question ici...');
  await saisie.fill(question);
  await saisie.press('Enter');
  await attendre(async () => envois.length > avant, 'la question part vers le chatbot');
  await expect(g.getByText('Réponse simulée.').last()).toBeVisible();
  return envois[envois.length - 1];
}

test.describe.serial('Le chatbot voit le cours lu ou écrit', () => {
  test.beforeAll(() => {
    if (!MOT_DE_PASSE) throw new Error('E2E_MOT_DE_PASSE manque (COUCHBASE_SEED_PASSWORD dans couchbase/.env du backend)');
  });

  test('dans le lecteur, le passage affiché part avec la question ; caché, il ne part plus', async ({ browser }, info) => {
    const envois: Envoi[] = [];
    const g = await nouvellePage(browser, envois);
    await connecter(g, ETUDIANT);
    await g.goto(`/fr/courses/${COURS}`);
    await expect(g.getByText(TITRE).first()).toBeVisible({ timeout: 120_000 });
    await ouvrirChatbot(g);
    await expect(g.getByText(/L'assistant voit :/)).toBeVisible();
    await expect(g.getByRole('button', { name: 'Explique-moi ce passage' })).toBeVisible();
    await g.screenshot({ path: info.outputPath('lecteur.png') });

    const premier = await demander(g, envois, 'Explique-moi ce passage');
    expect(premier.page).toBe(`/courses/${COURS}`);
    expect(premier.user_role).toBe('student');
    expect(premier.discipline).toBeUndefined();
    expect(premier.course?.title).toBe(TITRE);
    expect(premier.course?.editing).toBe(false);
    expect(premier.course?.text.length).toBeGreaterThan(0);

    // Étape suivante du cours : le chatbot voit le nouveau passage
    await g.getByRole('button', { name: /^Suivant/ }).first().click();
    await attendre(async () => {
      const envoi = await demander(g, envois, 'Et maintenant ?');
      return envoi.course?.text !== premier.course?.text;
    }, 'le passage envoyé suit la lecture');

    await g.getByRole('button', { name: 'Le cacher' }).click();
    await expect(g.getByText("L'assistant ne voit pas le cours.")).toBeVisible();
    const sansCours = await demander(g, envois, 'Une question sans le cours');
    expect(sansCours.course).toBeUndefined();
  });

  test('dans l\'éditeur, la partie du plan où est le curseur part avec la question', async ({ browser }, info) => {
    const envois: Envoi[] = [];
    const g = await nouvellePage(browser, envois);
    await connecter(g, ENSEIGNANT);
    await g.goto(`/fr/editor?courseId=${COURS}`);
    const texte = g.locator('.ProseMirror p').filter({ hasText: /\S/ }).first();
    await expect(texte).toBeVisible({ timeout: 120_000 });
    await texte.click();
    await ouvrirChatbot(g);
    await expect(g.getByText(/L'assistant voit :/)).toBeVisible();
    await expect(g.getByRole('button', { name: 'Relis ce passage et corrige-le' })).toBeVisible();
    await g.screenshot({ path: info.outputPath('editeur.png') });

    const envoi = await demander(g, envois, 'Relis ce passage et corrige-le');
    expect(envoi.page).toBe('/editor');
    expect(envoi.user_role).toBe('teacher');
    expect(envoi.course?.editing).toBe(true);
    expect(envoi.course?.title).toBe(TITRE);
    expect(envoi.course?.location).toMatch(/^(Partie|Chapitre|Section|Paragraphe|Notion|Exercice)/);
    expect(envoi.course?.text).toContain((await texte.innerText()).trim().slice(0, 40));
  });

  test('ailleurs, le chatbot ne voit aucun cours', async ({ browser }) => {
    const envois: Envoi[] = [];
    const g = await nouvellePage(browser, envois);
    await connecter(g, ETUDIANT);
    await g.goto('/fr/etudashboard/classes');
    await ouvrirChatbot(g);
    await expect(g.getByText(/L'assistant voit :/)).toHaveCount(0);
    await expect(g.getByRole('button', { name: 'Comment rejoindre une classe ?' })).toBeVisible();
    const envoi = await demander(g, envois, 'Comment rejoindre une classe ?');
    expect(envoi.page).toBe('/etudashboard/classes');
    expect(envoi.course).toBeUndefined();
  });
});
