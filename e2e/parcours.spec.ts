import { expect, request, test, type Browser, type Page } from '@playwright/test';

/**
 * Critère de fin de l'étape 5, rejoué à chaque lancement : un parcours complet, tout par les pages du site.
 * Un enseignant crée un cours, l'écrit dans l'éditeur et le publie ; un étudiant le retrouve dans la bibliothèque
 * par un mot du texte (Elasticsearch), s'inscrit, le lit ; l'enseignant accepte ; l'étudiant pose une question au
 * Notebook sur ce cours, et la vraie réponse de Groq doit venir du cours.
 *
 * Comptes du jeu de démarrage du backend (couchbase/seed), mot de passe dans E2E_MOT_DE_PASSE
 * (COUCHBASE_SEED_PASSWORD du fichier couchbase/.env du backend).
 */

const API = process.env.E2E_API ?? 'http://localhost:8080';
const MOT_DE_PASSE = process.env.E2E_MOT_DE_PASSE ?? '';
const ENSEIGNANT = process.env.E2E_ENSEIGNANT ?? 'enseignant@xccm1.test';
const ETUDIANT = process.env.E2E_ETUDIANT ?? 'etudiant@xccm1.test';

// Un fait inventé : Groq ne peut le connaître que par le cours. Un titre neuf à chaque lancement : le scénario se
// rejoue sur la même base
const MARQUE = Date.now().toString(36);
const TITRE = `Géographie de Bravalie ${MARQUE}`;
const MOT = 'Ostrelune';
const FAIT = `La capitale du royaume de Bravalie est ${MOT}, une ville bâtie sur trois collines au bord du lac Vermeil.`;
const QUESTION = 'Quelle est la capitale du royaume de Bravalie ?';

type Editeur = { getJSON(): Noeud; state: { selection: { constructor: { name: string }; $from: { depth: number; node(d: number): { type: { name: string } } | null } } } };
type Noeud = { type: string; attrs?: { title?: string }; content?: Noeud[]; text?: string };
type Element = { type: string; title?: string; children?: Element[] };

const texte = (g: Page) => g.evaluate(() => document.body.innerText);
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Clique le premier bouton ou lien visible dont le texte (ou le title) répond au motif. */
const cliquer = (g: Page, motif: string, selecteur = 'button,a') =>
  g.evaluate(([m, s]) => {
    const b = [...document.querySelectorAll<HTMLElement>(s)].find(
      (x) => x.offsetParent !== null && new RegExp(m).test((x.innerText || x.title || '').trim()));
    b?.click();
    return !!b;
  }, [motif, selecteur]);

/** Attend qu'une condition soit vraie, en la réessayant. */
const attendre = (condition: () => Promise<boolean>, message: string, timeout = 60_000) =>
  expect.poll(() => condition().catch(() => false), { message, timeout, intervals: [250, 500, 1000] }).toBe(true);

async function nouvellePage(browser: Browser, nom: string) {
  const contexte = await browser.newContext();
  const g = await contexte.newPage();
  g.on('pageerror', (e) => console.log(`erreur de la page (${nom}) :`, e.message.slice(0, 200)));
  g.on('response', (r) => {
    if (r.status() >= 500 && r.url().startsWith(API)) console.log(`HTTP ${r.status()} ${r.request().method()} ${r.url()}`);
  });
  return g;
}

async function connecter(g: Page, email: string) {
  await g.goto('/fr/login');
  await g.locator('input[type=email]').fill(email);
  await g.locator('input[type=password]').fill(MOT_DE_PASSE);
  await g.getByRole('button', { name: /connecter|connexion/i }).last().click();
  await g.waitForURL((url) => !url.pathname.includes('login'), { timeout: 60_000 });
  await g.waitForLoadState('networkidle').catch(() => { });
}

const resume = (n: Noeud): string => n.type + (n.attrs?.title ? `(${n.attrs.title})` : '')
  + (n.content ? '[' + n.content.map(resume).join(',') + ']' : n.text ? `"${n.text.slice(0, 30)}"` : '');
const resumeArbre = (n: Element): string => n.type + (n.title ? `(${n.title})` : '')
  + (n.children?.length ? '[' + n.children.map(resumeArbre).join(',') + ']' : '');

/** Tape dans le champ de titre du dernier élément de ce niveau. */
async function titrer(g: Page, niveau: string, titre: string) {
  const champ = g.locator(`textarea.node-${niveau}-input`).last();
  await champ.click({ clickCount: 3 });
  await champ.pressSequentially(titre, { delay: 10 });
  await pause(300);
}

test.describe.serial('Parcours complet sur Couchbase (critère de l\'étape 5)', () => {
  test.beforeAll(() => {
    if (!MOT_DE_PASSE) {
      throw new Error('E2E_MOT_DE_PASSE manque : le mot de passe des comptes du jeu de démarrage '
        + '(COUCHBASE_SEED_PASSWORD dans couchbase/.env du backend)');
    }
  });

  test('un enseignant publie un cours, un étudiant le trouve, le lit et interroge le Notebook', async ({ browser }, info) => {
    const capture = (g: Page, nom: string) => g.screenshot({ path: info.outputPath(`${nom}.png`) });
    let coursId = 0;
    const prof = await nouvellePage(browser, 'enseignant');

    await test.step('l\'enseignant crée le cours depuis son tableau de bord', async () => {
      await connecter(prof, ENSEIGNANT);
      await prof.goto('/fr/profdashboard');
      await attendre(() => cliquer(prof, '^Nouveau Cours$'), 'bouton « Nouveau Cours »');
      await prof.locator('input[placeholder^="Ex : Architecture"]').fill(TITRE);
      await prof.locator('select').filter({ has: prof.locator('option', { hasText: 'Informatique' }) }).first()
        .selectOption({ label: 'Informatique' });
      await prof.locator('textarea').first().fill('Les villes et les paysages du royaume imaginaire de Bravalie.');
      await cliquer(prof, '^Créer le cours$');
      await attendre(async () => /Cours créé/.test(await texte(prof)), 'message « Cours créé »');
      await prof.goto('/fr/profdashboard?tab=compositions');
      await attendre(async () => (await texte(prof)).includes(TITRE), 'le cours est dans « Mes cours »');
    });

    await test.step('il l\'écrit dans l\'éditeur, et Couchbase a la même structure', async () => {
      await prof.evaluate((t) => {
        let x: HTMLElement | null | undefined = [...document.querySelectorAll<HTMLElement>('div')].filter((d) => d.innerText?.startsWith(t)).at(-1);
        while (x && !x.querySelector('[title="Modifier le cours"]')) x = x.parentElement;
        x?.querySelector<HTMLElement>('[title="Modifier le cours"]')?.click();
      }, TITRE);
      await prof.waitForFunction(() => location.pathname.includes('/editor')
        && !!(document.querySelector('.ProseMirror') as unknown as { editor?: Editeur } | null)?.editor, null, { timeout: 120_000 });
      coursId = Number(new URL(prof.url()).searchParams.get('courseId'));
      expect(coursId, 'l\'éditeur a le numéro du cours dans son adresse').toBeGreaterThan(0);
      await pause(2500);

      // Un clic dans l'éditeur vide sélectionne tout le document. « Partie » crée partie > chapitre > paragraphe >
      // notion et met le curseur dans la notion : on tape aussitôt, et la structure doit rester entière
      await prof.locator('.ProseMirror').click();
      await prof.locator('select').first().selectOption('partie');
      await pause(700);
      const selection = await prof.evaluate(() => {
        const s = (document.querySelector('.ProseMirror') as unknown as { editor: Editeur }).editor.state.selection;
        return s.constructor.name + ' dans ' + s.$from.node(s.$from.depth - 1)?.type.name;
      });
      expect(selection, 'après « Partie », le curseur est dans la notion').toBe('TextSelection dans notion');
      await prof.keyboard.type(FAIT, { delay: 8 });
      await titrer(prof, 'partie', 'Le royaume');
      await titrer(prof, 'chapitre', 'Les villes');
      await titrer(prof, 'paragraphe', 'La capitale');
      const contenu = resume(await prof.evaluate(() =>
        (document.querySelector('.ProseMirror') as unknown as { editor: Editeur }).editor.getJSON()));
      expect(contenu, 'la structure est entière et le texte est dans la notion').toBe('doc[partie(Le royaume)[chapitre(Les villes)[paragraphe(La capitale)[notion(Notion)[paragraph[text"'
        + FAIT.slice(0, 30) + '"]]]]]]');
      await expect(prof.locator('#etat-enregistrement'), 'l\'éditeur enregistre').toHaveText(/^Enregistré/, { timeout: 60_000 });

      const api = await request.newContext({ baseURL: API });
      const connexion = await (await api.post('/api/v1/auth/login', { data: { email: ENSEIGNANT, password: MOT_DE_PASSE } })).json();
      const arbre = await (await api.get(`/courses/${coursId}/tree`, { headers: { Authorization: `Bearer ${connexion.data.token}` } })).json();
      expect((arbre.data?.elements ?? []).map(resumeArbre).join(' | '))
        .toMatch(/PARTIE\(Le royaume\)\[CHAPITRE\(Les villes\)\[PARAGRAPHE\(La capitale\)\[NOTION/i);
      await api.dispose();
      await capture(prof, '1-editeur');

      await prof.reload();
      await expect(prof.locator('.ProseMirror'), 'après rechargement, le texte revient de Couchbase')
        .toContainText(`${MOT}, une ville`, { timeout: 120_000 });
    });

    await test.step('il le publie', async () => {
      await prof.locator('#btn-publish-course').click();
      await attendre(() => cliquer(prof, '^Publier maintenant$'), 'bouton « Publier maintenant »');
      await expect(prof.locator('#etat-publication'), 'le cours est en ligne').toHaveAttribute('data-etat', 'aJour', { timeout: 60_000 });
      await capture(prof, '2-publie');
    });

    const eleve = await nouvellePage(browser, 'étudiant');
    const recherche = eleve.locator('input[placeholder^="Rechercher un cours"]');

    await test.step('l\'étudiant le trouve dans la bibliothèque par un mot du texte, et s\'inscrit', async () => {
      await connecter(eleve, ETUDIANT);
      await eleve.goto('/fr/bibliotheque');
      // L'index Elasticsearch se met à jour juste après la publication : on recommence la recherche
      await attendre(async () => {
        await recherche.fill(MOT);
        await pause(1500);
        return (await texte(eleve)).includes(TITRE);
      }, `la bibliothèque trouve le cours en cherchant « ${MOT} »`, 30_000);
      await capture(eleve, '3-recherche');

      const cliquerCarte = (motif: string) => eleve.evaluate(([t, m]) => {
        let x: HTMLElement | null | undefined = [...document.querySelectorAll<HTMLElement>('div')].filter((d) => d.innerText?.includes(t)).at(-1);
        while (x && ![...x.querySelectorAll('button')].some((b) => new RegExp(m).test(b.innerText.trim()))) x = x.parentElement;
        const bouton = x && [...x.querySelectorAll('button')].find((b) => new RegExp(m).test(b.innerText.trim()));
        bouton?.click();
        return !!bouton;
      }, [TITRE, motif]);
      await attendre(() => cliquerCarte('^S\'inscrire$'), '« S\'inscrire » sur la carte du cours');
      await attendre(async () => (await texte(eleve)).includes('En attente de validation'), 'la demande attend l\'enseignant');
    });

    await test.step('il ouvre le cours et lit le texte', async () => {
      await eleve.locator(`a[href$="/courses/${coursId}"]`).first().click();
      await eleve.waitForURL((url) => url.pathname.endsWith(`/courses/${coursId}`));
      await attendre(async () => (await texte(eleve)).includes('La capitale'), 'le sommaire montre « La capitale »', 120_000);
      await attendre(() => eleve.evaluate(() => {
        const t = [...document.querySelectorAll<HTMLElement>('aside *, nav *, div *')].find((x) => x.offsetParent !== null
          && x.innerText?.trim() === 'La capitale' && ![...x.children].some((e) => (e as HTMLElement).innerText?.trim() === 'La capitale'));
        t?.click();
        return !!t;
      }), 'ouvrir « La capitale » depuis le sommaire');
      await attendre(async () => (await texte(eleve)).includes(`${MOT}, une ville`), 'le texte du cours se lit');
      await capture(eleve, '4-lecture');
    });

    await test.step('l\'enseignant accepte la demande', async () => {
      await prof.goto('/fr/profdashboard?tab=inscriptions');
      await attendre(async () => (await texte(prof)).includes(TITRE), 'la demande apparaît chez l\'enseignant');
      const accepte = await prof.evaluate((t) => {
        const x = [...document.querySelectorAll<HTMLElement>('div,li')].filter((d) => d.innerText?.includes(t) && /Accepter/.test(d.innerText)).at(-1);
        const bouton = x && [...x.querySelectorAll('button')].find((b) => /Accepter/.test(b.innerText));
        bouton?.click();
        return !!bouton;
      }, TITRE);
      expect(accepte, 'bouton « Accepter »').toBe(true);
      await attendre(async () => /accepté/i.test(await texte(prof)), 'la demande est acceptée');

      await eleve.goto('/fr/bibliotheque');
      await recherche.fill(MOT);
      await attendre(async () => {
        const t = await texte(eleve);
        const i = t.indexOf(TITRE);
        return i >= 0 && /Se desinscrire|% complete/.test(t.slice(i, i + 300));
      }, 'la carte montre l\'étudiant inscrit');
      await capture(eleve, '5-inscrit');
    });

    await test.step('l\'étudiant interroge le Notebook sur ce cours, et Groq répond par le cours', async () => {
      await eleve.goto('/fr/notebook');
      await attendre(() => cliquer(eleve, '^Créer$'), 'bouton « Créer »');
      await eleve.waitForURL(/\/notebook\/[0-9a-f-]{36}/);
      await attendre(() => cliquer(eleve, 'Un cours$'), 'bouton « Un cours »');
      await eleve.locator('input[placeholder="Rechercher un cours ou un enseignant"]').fill(MARQUE);
      await attendre(() => cliquer(eleve, TITRE), '« Un cours » propose le cours publié');
      const question = eleve.locator('textarea[placeholder="Posez votre question..."]');
      await attendre(async () => await question.isVisible() && !(await texte(eleve)).includes('Lecture en cours'),
        'la source est lue', 120_000);
      await question.fill(QUESTION);
      if (!(await cliquer(eleve, '^Envoyer$'))) await question.press('Enter');

      const reponse = async () => (await texte(eleve)).split(QUESTION).slice(1).join('');
      // Si Groq refuse (clé, quota, modèle retiré), la page le dit : le message d'échec montre ce qu'elle affiche
      await expect.poll(async () => {
        const r = await reponse();
        return r.includes(MOT) && r.includes('La capitale') && !r.includes('L\'assistant lit vos sources')
          ? 'cite le cours' : r.slice(0, 400);
      }, { message: `la réponse de Groq dit « ${MOT} » et renvoie à la notion « La capitale »`, timeout: 120_000, intervals: [500, 1000] }).toBe('cite le cours');
      // La réponse s'écrit au fil de l'eau : on attend qu'elle ne bouge plus
      let avant = '';
      await attendre(async () => { const t = await texte(eleve); const stable = t === avant; avant = t; return stable; },
        'la réponse est complète', 45_000);
      console.log('réponse de Groq :', (await reponse()).split(/\n\s*\d+ source/)[0].replace(/\s+/g, ' ').slice(0, 400));
      await capture(eleve, '6-notebook');
    });
  });
});
