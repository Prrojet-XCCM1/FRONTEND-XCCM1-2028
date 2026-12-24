# FRONTEND-XCCM1-2028
Amelioration des interfaces de la plateforme. 

## Vérifications

```bash
npm ci
npm run lint     # affiché, ne bloque pas encore : il reste des erreurs anciennes à corriger
npm run build    # construction, avec la vérification des types TypeScript
```

Sur GitHub, `.github/workflows/tests.yml` lance le lint et la construction à chaque push, sur toutes les branches.
Seule la construction bloque. Aucun déploiement, aucun secret.

## Scénarios de bout en bout

`e2e/parcours.spec.ts` (Playwright) rejoue le critère de fin de l'étape 5, tout par les pages du site : un
enseignant crée un cours, l'écrit dans l'éditeur et le publie ; un étudiant le retrouve dans la bibliothèque par un mot
du texte, s'inscrit et le lit ; l'enseignant accepte ; l'étudiant pose une question au Notebook sur ce cours. La
réponse vient du vrai Groq et doit citer un fait inventé que seul le cours contient. Compter 3 minutes.

Il se lance sur le poste, contre un site qui tourne déjà (pas sur GitHub) :

- backend en mode Couchbase (`xccm1.stockage.*=couchbase`), sur une base chargée avec le jeu de démarrage
  (`couchbase/charger.sh` du backend), avec Elasticsearch ;
- service LLM avec sa clé Groq, branché sur la même base ;
- frontend (`npm run dev`), dont `NEXT_PUBLIC_API_BASE_URL` vise ce backend.

```bash
npx playwright install chromium        # une fois ; ou E2E_CHROME=/usr/bin/google-chrome pour un Chrome installé
E2E_API=http://localhost:8080 E2E_MOT_DE_PASSE=<COUCHBASE_SEED_PASSWORD du backend> npm run e2e
```

| Variable | Rôle | Défaut |
| --- | --- | --- |
| `E2E_URL` | adresse du frontend | `http://localhost:3000` |
| `E2E_API` | adresse du backend | `http://localhost:8080` |
| `E2E_MOT_DE_PASSE` | mot de passe des comptes du jeu de démarrage | obligatoire |
| `E2E_ENSEIGNANT`, `E2E_ETUDIANT` | comptes utilisés | `enseignant@xccm1.test`, `etudiant@xccm1.test` |
| `E2E_CHROME` | Chrome déjà installé, à la place du Chromium de Playwright | |

Chaque lancement crée un cours au titre neuf : le scénario se rejoue sur la même base. Les captures de chaque étape
sont dans `test-results/` ; en cas d'échec, `npx playwright show-report` montre aussi la trace. Si Groq refuse
(clé, quota, modèle retiré), le message d'échec montre ce que la page affiche à la place de la réponse.
