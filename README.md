# FRONTEND-XCCM1-2028

Web interface of the XCCM1 platform (Next.js 16): teachers design courses, students read them, use the chatbot and
the Notebook. It talks to the backend (`Backend-XCCM1-2028`) and to the chatbot. The previous team's documentation is
kept in [README1.md](README1.md).

## Checks

```bash
npm ci
npm run lint     # reported, not blocking yet: old errors remain to be fixed
npm run build    # production build, with the TypeScript type check
```

On GitHub, `.github/workflows/tests.yml` runs the lint and the build on every push, on every branch. Only the build
blocks. No deployment, no secrets.

## End-to-end scenario

`e2e/parcours.spec.ts` (Playwright) replays the end criterion of step 5 of the Couchbase migration, entirely through
the site's pages: a teacher creates a course, writes it in the editor and publishes it; a student finds it in the
library by a word of its text, enrols and reads it; the teacher accepts the enrolment; the student asks the Notebook a
question about this course. The answer comes from the real Groq model and must quote an invented fact that only the
course contains. Allow 3 minutes.

It runs on a development machine, against a site that is already running (not on GitHub):

- the backend, on a Couchbase database loaded with the seed data (`couchbase/charger.sh` in the backend), with
  Elasticsearch;
- the LLM service with its Groq key, connected to the same database;
- the frontend (`npm run dev`), whose `NEXT_PUBLIC_API_BASE_URL` points to this backend.

```bash
npx playwright install chromium        # once; or E2E_CHROME=/usr/bin/google-chrome to use an installed Chrome
E2E_API=http://localhost:8080 E2E_MOT_DE_PASSE=<the backend's COUCHBASE_SEED_PASSWORD> npm run e2e
```

| Variable | Purpose | Default |
| --- | --- | --- |
| `E2E_URL` | frontend address | `http://localhost:3000` |
| `E2E_API` | backend address | `http://localhost:8080` |
| `E2E_MOT_DE_PASSE` | password of the seed accounts | required |
| `E2E_ENSEIGNANT`, `E2E_ETUDIANT` | accounts used (teacher, student) | `enseignant@xccm1.test`, `etudiant@xccm1.test` |
| `E2E_CHROME` | an installed Chrome, instead of Playwright's Chromium | |

`e2e/chatbot.spec.ts` checks what the chatbot widget sends: the passage on the screen in the course reader, the part
of the plan where the cursor is in the editor, nothing elsewhere. The chatbot is never called: the scenario answers in
its place, so it needs neither the chatbot nor the LLM service, only the backend on the seed data (it opens the course
"Introduction à Python"). About 30 seconds: `npm run e2e -- e2e/chatbot.spec.ts`.

Each run creates a course with a new title, so the scenario can be replayed on the same database. Screenshots of
every step are in `test-results/`; after a failure, `npx playwright show-report` also shows the trace. If Groq
refuses (key, quota, retired model), the failure message shows what the page displays instead of the answer.

## Deployment

The site is deployed on Vercel. Project variables: `NEXT_PUBLIC_API_BASE_URL` (the backend's public address) and
`NEXT_PUBLIC_CHATBOT_API_URL` (the chatbot, `<backend address>/ai/api` behind the server's nginx). See
`deploiement/README.md` in the backend repository.
