import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/**
 * Le lecteur et les exports (PDF, Word) montrent les tableaux et le code d'un cours généré.
 *
 * La première notion du cours « Introduction à Python » (cours::1, jeu de démarrage couchbase/seed) est remplacée,
 * dans la réponse du backend, par un contenu comme celui du générateur : titre répété en tête, tableau (bloc de code
 * « tableau »), code assembleur, formule. Rien n'est écrit dans la base. Mot de passe dans E2E_MOT_DE_PASSE.
 */

const MOT_DE_PASSE = process.env.E2E_MOT_DE_PASSE ?? '';
// L'enseignant du jeu : il peut toujours télécharger (l'étudiant du jeu suit le cours par sa classe)
const ENSEIGNANT = process.env.E2E_ENSEIGNANT ?? 'enseignant@xccm1.test';
const COURS = 1;
const TITRE_NOTION = 'Registres';

const texte = (t: string, marks?: { type: string }[]) => ({ type: 'text', text: t, ...(marks ? { marks } : {}) });

const CONTENU = [
  { type: 'heading', attrs: { level: 2 }, content: [texte(TITRE_NOTION)] },
  {
    type: 'paragraph',
    content: [
      texte('Les registres sont des unités de stockage '),
      texte('internes', [{ type: 'bold' }]),
      texte(' au processeur ; un accès coûte '),
      { type: 'math', attrs: { tex: 't_{acc} = 1' } },
      texte(' cycle.'),
    ],
  },
  { type: 'heading', attrs: { level: 3 }, content: [texte('Types de registres')] },
  {
    type: 'codeBlock',
    attrs: { language: 'tableau' },
    content: [
      texte(
        'Catégorie | Exemple (x86) | Rôle principal\n---\n' +
          'Registres généraux | EAX, EBX, ECX, EDX | Stockage temporaire de valeurs.\n' +
          'Registres de pointeur | ESP, EBP | Gestion de la pile (stack).',
      ),
    ],
  },
  { type: 'paragraph', content: [texte('Un exemple :')] },
  { type: 'codeBlock', attrs: { language: 'asm' }, content: [texte('mov eax, 5      ; eax ← 5\nadd eax, ebx\nret')] },
  { type: 'paragraph', content: [texte('Fin de la notion.')] },
];

type Element = { type: string; title?: string; content?: unknown; children?: Element[] };

/** Remplace la première notion de l'arbre. Rend vrai si une notion a été trouvée. */
function remplacerNotion(elements: Element[]): boolean {
  for (const e of elements) {
    if (e.type === 'NOTION') {
      e.title = TITRE_NOTION;
      e.content = CONTENU;
      return true;
    }
    if (e.children && remplacerNotion(e.children)) return true;
  }
  return false;
}

async function connecter(g: Page, email: string) {
  await g.goto('/fr/login');
  await g.locator('input[type=email]').fill(email);
  await g.locator('input[type=password]').fill(MOT_DE_PASSE);
  await g.getByRole('button', { name: /connecter|connexion/i }).last().click();
  await g.waitForURL((url) => !url.pathname.includes('login'), { timeout: 60_000 });
}

test('le lecteur, le PDF et le Word montrent le tableau et le code', async ({ page: g }, info) => {
  test.skip(!MOT_DE_PASSE, 'E2E_MOT_DE_PASSE manque');
  g.on('pageerror', (e) => console.log('erreur de la page :', e.message.slice(0, 200)));

  let remplacee = false;
  await g.route(`**/courses/${COURS}/tree**`, async (route) => {
    const reponse = await route.fetch();
    const corps = await reponse.json();
    const elements: Element[] = corps?.data?.elements ?? [];
    remplacee = remplacerNotion(elements) || remplacee;
    await route.fulfill({ response: reponse, json: corps });
  });

  await connecter(g, ENSEIGNANT);
  await g.goto(`/fr/courses/${COURS}`);

  await test.step('le lecteur affiche un vrai tableau et du code sans fond par ligne', async () => {
    const tableau = g.locator('.tableau-cours table');
    for (let i = 0; i < 15 && !(await tableau.first().isVisible().catch(() => false)); i++) {
      await g.getByRole('button', { name: /^Suivant/ }).first().click();
      await g.waitForTimeout(800);
    }
    expect(remplacee, 'la réponse du backend contient une notion').toBe(true);
    await expect(tableau.first()).toBeVisible();
    await expect(tableau.locator('th').first()).toHaveText('Catégorie');
    await expect(tableau.locator('tbody tr')).toHaveCount(2);
    await expect(g.locator('.prose pre code').first()).toContainText('mov eax, 5');
    // Le titre de la notion est son étiquette ; le titre répété en tête du contenu n'est plus affiché
    await expect(g.locator('.prose h2', { hasText: TITRE_NOTION })).toHaveCount(0);
    await expect(g.locator('.prose h3', { hasText: 'Types de registres' })).toHaveCount(1);
    await tableau.first().scrollIntoViewIfNeeded();
    await g.screenshot({ path: info.outputPath('lecteur.png'), fullPage: false });
  });

  const telecharger = async (choix: () => Promise<void>) => {
    await g.locator('button.fixed:has(svg.lucide-download)').click();
    // La fenêtre se rouvre où on l'a laissée : au choix de l'orientation, après un PDF
    const retour = g.getByText('← Retour');
    if (await retour.isVisible().catch(() => false)) await retour.click();
    const attente = g.waitForEvent('download', { timeout: 120_000 });
    await choix();
    const fichier = await attente;
    const chemin = info.outputPath(fichier.suggestedFilename());
    await fichier.saveAs(chemin);
    return { nom: fichier.suggestedFilename(), contenu: readFileSync(chemin) };
  };

  await test.step('le PDF portrait se télécharge', async () => {
    const { nom, contenu } = await telecharger(async () => {
      await g.getByText('Format PDF').click();
      await g.getByText('Portrait', { exact: true }).click();
    });
    expect(nom).toMatch(/\.pdf$/);
    expect(contenu.subarray(0, 4).toString()).toBe('%PDF');
    expect(contenu.length).toBeGreaterThan(20_000);
  });

  await test.step('le PDF paysage se télécharge', async () => {
    const { contenu } = await telecharger(async () => {
      await g.getByText('Format PDF').click();
      await g.getByText('Paysage', { exact: true }).click();
    });
    expect(contenu.subarray(0, 4).toString()).toBe('%PDF');
  });

  await test.step('le Word contient le tableau et le code', async () => {
    const { nom, contenu } = await telecharger(async () => {
      await g.getByText('Format Word').click();
    });
    expect(nom).toMatch(/\.doc$/);
    const html = contenu.toString('utf8');
    expect(html).toContain('<table');
    expect(html).toContain('Catégorie');
    expect(html).toContain('<pre');
    expect(html).toContain('mov eax, 5');
  });
});
