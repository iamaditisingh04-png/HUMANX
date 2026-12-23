# HUMANX — Explore. Understand. Experience.

An immersive scientific learning platform that lets students explore human anatomy, understand physiological
processes, investigate diseases and learn through interactive simulations and AI-powered guidance.

One real anatomical model (Z-Anatomy) is shared by every world: explore structures, watch physiology run, dissect
layer by layer, investigate conditions, ask a source-grounded tutor, test yourself, read research, and follow your
progress, all in one experience.

## Live Demo

**🌐 Live website: [humanx-as.vercel.app](https://humanx-as.vercel.app)**

**📦 GitHub repository: [iamaditisingh04-png/HUMANX](https://github.com/iamaditisingh04-png/HUMANX)**

Every world can be explored without signing in; your progress is saved in your browser until you sign in.

**Version 1.0.0-rc.1.**

| Document | For |
|---|---|
| [`docs/RELEASE_REPORT.md`](docs/RELEASE_REPORT.md) | Release status, verified results and what is still pending |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Hosting, environment, Supabase, post-deploy checks, backups, rollback |
| [`docs/DEMO.md`](docs/DEMO.md) | An 8–10 minute demo script with a fallback plan |
| [`docs/RELEASE_NOTES.md`](docs/RELEASE_NOTES.md) | What's in v1.0 |
| [`docs/v1-release-report.md`](docs/v1-release-report.md) | Detailed status of each feature, with the evidence |
| [`docs/security-report.md`](docs/security-report.md) | Security audit and fixes |

## Worlds

| World | Route | Needs | Status |
|---|---|---|---|
| World Hub and cinematic opening | `/` | — | Complete and verified |
| Body Explorer and Guided journey | `/explorer`, `/tour` | — | Complete and verified |
| Living Human (physiology simulations) | `/living` | — | Complete and verified |
| Dissection Lab | `/dissection` | — | Complete and verified |
| Pathology Lab | `/diseases` (`/pathology` redirects) | — | Complete and verified |
| HUMANX Intelligence (tutor) and Medical library | `/intelligence`, `/library` | AI key for live answers | Demo mode verified; live AI not tested here |
| Challenge Arena | `/arena` | — | Complete and verified |
| Immersive Mode | `/immersive` | — | Implemented; AR untested on a real device |
| Research Lab | `/research` | AI key for the assistant | Implemented; AI parts and sync untested |
| My learning (progress, revision, achievements) | `/learning` | Accounts for sync | Browser mode verified; account sync untested |
| Virtual Classroom | `/classroom` | Accounts | Implemented; needs real multi-user testing |
| Courses and Faculty Studio | `/courses`, `/studio` | Accounts | Implemented; needs testing against Supabase |

Everything without "Accounts" works with no configuration at all; progress is then kept in the browser.
The anatomy is educational and simplified: HUMANX is not a clinical tool and gives no medical advice.

## Quick start

Requirements: Node.js 22.18 or newer (24 recommended) and npm.

```
npm install
npm run dev          # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build (type-checked) and server |
| `npm run typecheck` | TypeScript, non-incremental |
| `npm test` | Unit, route and database tests (no real AI or network calls; the SQL tests run every migration in PGlite) |
| `npm run setup:mediapipe` | Re-copy MediaPipe WebAssembly and the hand model into `public/mediapipe` |
| `npm run generate:model` | Rebuild the simple placeholder model (the real model comes from `scripts/z-anatomy/`) |

On Windows with the project inside OneDrive, OneDrive can lock files in `.next` and make `next build` fail with
`EPERM`. Build into another folder instead: `HUMANX_DIST_DIR=.next-verify npm run build` (git-ignored).
Next.js adds that folder to `tsconfig.json`'s `include`; leave that change out of commits.

## Configuration

Every variable is optional; copy [`.env.example`](.env.example) to `.env.local`. The server checks them at start
and logs problems by name, never their values.

| Variable | Where | Turns on |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public by design (RLS protects data) | Accounts: sync, classroom, courses, studio |
| `ANTHROPIC_API_KEY` | server only | Live tutor answers, AI quizzes and summaries, Research Lab assistant |
| `NCBI_API_KEY` | server only | Higher NCBI rate limit for research and library searches |
| `HUMANX_TRUSTED_PROXIES` | server only | Correct per-visitor rate limits behind your own proxy (not needed on Vercel) |
| `HUMANX_DIST_DIR` | build | Alternative build folder (see above) |

Never put a secret in a `NEXT_PUBLIC_` variable, and never add a Supabase service-role key: HUMANX does not use one.

## Deployment

HUMANX deploys as a single Next.js app (pages, API routes and 3D assets together). Vercel works with no
configuration file; any Node host with HTTPS works too. Full steps, Supabase production settings, the post-deploy
checklist, backups and rollback: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Security notes

- **Secrets:** server-only keys (`ANTHROPIC_API_KEY`, `NCBI_API_KEY`) are never sent to the browser. The only
  public values are the Supabase URL and its publishable key, and row-level security protects the data. No
  service-role key is used anywhere.
- **Roles and grading:** faculty and admin roles live in the database and are checked on the server; nothing the
  browser sends can grant a role. Course answer keys stay on the server until a student has answered.
- **Requests:** every request gets security headers and an `X-Request-Id`. API routes validate input, and the AI
  routes refuse other sites' origins and are rate-limited.
- **Logs:** structured, with tokens, keys and personal fields redacted.
- **Privacy:** hand tracking runs on the device, and video is never stored or uploaded. Students can export or
  delete their account data from My learning.
- Details, and what still needs doing outside the code: [`docs/security-report.md`](docs/security-report.md).

## Architecture

- **Next.js 16 App Router** (`src/app`): pages per world, API routes under `src/app/api`, `src/proxy.ts` (request ids
  and Supabase session refresh), `src/instrumentation.ts` (configuration check and structured error logs).
- **One 3D viewport** (`src/components/anatomy/`, React Three Fiber) loaded client-side with `next/dynamic`; each
  world adds its own layers to it. `src/lib/store.ts` (Zustand) is the only link between the scene and the UI.
- **Worlds** in `src/features/<world>/`; shared content in `src/data/` (organ `id` = mesh name in the GLB).
  `src/data/worlds.ts` is the single list of worlds, their routes and their honest status.
- **Learning record** (`src/features/progress/`): every world reports activity through one call; XP, mastery,
  revision and achievements are computed from those events by published rules.
- **Server:** AI and research calls are server-side only (`src/lib/tutor`, `src/lib/research`, `src/lib/medical`);
  accounts use Supabase with Row Level Security and `SECURITY DEFINER` functions (`supabase/migrations/`).
- More: [`docs/phase-8-9-architecture.md`](docs/phase-8-9-architecture.md),
  [`docs/integration-inventory.md`](docs/integration-inventory.md), and the detailed reference below.
- **Two bodies:** `src/lib/modelConfig.ts` registers the female and male models. `src/data/manifests/` (generated) says what each file
  really contains; `inModel`, `variantsWith` and `variantFor` are the only way to ask. Shared structures have the same id in both, so progress
  carries over. `openBodyWith()` in the store opens the body that has a structure.
- `scripts/z-anatomy/` and `scripts/female/`: build pipelines for the two models. `npm run build:manifest` after any change,
  `npm run validate:models` to measure joints, skin fit and overlaps. Status: [`docs/ANATOMY_INTEGRATION_REPORT.md`](docs/ANATOMY_INTEGRATION_REPORT.md).

## Known limitations

- Anatomy is a simplified educational model (a male body with 53 structures and a female one with 54, each based on one source; see `ASSETS.md`); no pathological 3D models exist, so the Pathology Lab
  highlights normal structures beside labelled schematics.
- Account features (sync, classroom, courses, studio) have been tested against a local Postgres (PGlite) only, not
  against a real Supabase project; the classroom has not been tested with several people.
- Live AI has not been exercised here (no key); demo answers are labelled *Demo, not AI*.
- AR in Immersive Mode is offered only where the browser supports WebXR and has not been tried on a real AR device.
- Rate limits are per server instance and in memory.
- Every page loads HUMANX's written content (about 100 KB compressed), because the learning record validates
  activity against it.

## Feature reference
- **Explorer** (`/explorer`) — select, isolate, layers, labels, inspector.
- **Medical references** — `src/app/api/medical/{topics,research}/route.ts` proxy
  [MedlinePlus](https://medlineplus.gov/about/developers/webservices/) and
  [NCBI E-utilities](https://www.ncbi.nlm.nih.gov/books/NBK25501/) (PubMed reviews).
  Server `fetch` cache: 24 h (MedlinePlus) / 6 h (PubMed); responses send `Cache-Control: max-age=3600`.
  Only known organ ids or plain-text terms are accepted. Optional `NCBI_API_KEY` in `.env.local`.
  Curated `src/data/diseases.ts` remains the offline fallback. Query mapping: `src/data/medicalQueries.ts`.
- **Tour guide** (explorer → *Start guided tour*, `src/features/tour-guide/`) — 14 steps across 6 systems;
  each step frames + highlights its organs, selects them in the inspector, and sets the layer.
  Next / Previous / Play-Pause / Exit, progress bar, ← → / Esc keys, beginner/advanced text,
  optional speech (Web Speech API). Picking another structure pauses the tour.
- **Disease Explorer** (`/diseases`, `src/features/disease-explorer/`) — 8 conditions across 4 systems
  (`src/data/diseaseProfiles.ts`): search, system filter, affected structures highlighted in 3D, Healthy/Affected
  toggle, *Normal anatomy* reset. Overview/causes/symptoms/diagnosis/treatment come live from the condition's
  MedlinePlus page (`/api/medical/condition?disease=<id>`, split into sections by `src/lib/medical/summarySections.ts`;
  text unchanged; summaries without headings are grouped by keyword and labelled *auto-grouped*). PubMed reviews via
  `/api/medical/research?disease=<id>`. Healthy-vs-affected text and the organ mapping are HUMANX educational summaries
  linked to NIH pages; artery/airway/alveoli/gut-wall diagrams are labelled schematics. **No pathological 3D models exist** —
  the viewer only highlights normal structures.
- **HUMANX Intelligence** (`/intelligence`, and *Ask* in every world; `src/features/{ai-tutor,learning,intelligence}/`)
  - **Context:** only ids of what is on screen (world, structure, disease, simulation, tour step) and the level are sent;
    the server checks each id and adds the matching sourced HUMANX text (`src/lib/tutor/context.ts`).
  - **Live mode:** set `ANTHROPIC_API_KEY` in `.env.local` (server only). `/api/tutor` streams answers from Claude
    (`claude-opus-5-5`); `/api/tutor/quiz` and `/api/tutor/summary` use structured output. 12 requests/min per IP,
    counted in memory per server process: use a shared store when running several instances.
  - **Demo mode (no key):** rule-based answers from HUMANX content, always labelled *Demo, not AI*.
  - **Actions:** the AI can only name actions from a fixed list (`actions.ts`); ids are validated, the student clicks to
    run them, and `runAction.ts` reports what really happened. Disruptive navigation asks first.
  - **Voice:** Web Speech API. The browser may send speech to its own service; HUMANX never receives audio.
  - **Progress, notes, quizzes** are stored in this browser only (`humanx-learning` in localStorage).
- **Challenge Arena** (`/arena`, `src/features/challenge-arena/`)
  - **Modes:** Anatomy Explorer (3D), Quick Play, System Mastery, Timed, Clinical Reasoning (fictional cases), Daily, revision.
  - **Questions** live in `bank/`, apart from the UI: curated ones plus ones generated from existing sourced HUMANX content.
    Each has a category, difficulty, answer, explanation, topic and source link. `tests/arena*.test.ts` check them all, and draw
    every 3D question to make sure its structure is visible. Structures missing from the model are never asked for in 3D.
  - **Daily Challenge:** the date picks six questions from the same bank. No new content is written daily, so questions repeat.
  - **Scoring** rules are in `scoring.ts`; *How XP works* in the arena shows the same text.
  - **Record:** this browser only (`humanx-arena` in localStorage), guest only. No accounts, so no leaderboard.
  - **Ask why** sends only the question id and the given answer; the server looks the question up in its own bank.
- **World Hub opening** (`/`, `src/features/world-hub/intro/`) — plays once per browser session on the first visit
  to the hub; *Replay intro* in the hub header plays it again. It runs inside the hub's own 3D scene, with no video
  and no extra downloads: the heart in the dark, a rim-lit silhouette, a scanning line, then the skeleton,
  heart and circulation, breathing lungs, nerve signals and the full body, followed by the title.
  - *Skip intro* (or Esc) blends into the hub in under a second. Nothing keeps running after it ends.
  - Sound is off by default. *Sound on* starts synthesized Web Audio (a drone, a heartbeat and a chord), and it
    stops when the intro ends.
  - Reduced motion shows a still title card instead. If the model is a placeholder or fails to load, the words play
    on their own.
  - The blood paths and nerve pathways are the Living Human's schematic paths, and the captions say so.
- **Immersive Mode** (`/immersive`, `src/features/immersive/`; *Immersive* in the top bar of every world and in the hub)
  - **Getting around:** full-screen spatial exploration by mouse, touch and keyboard (? lists the keys). Labels sit
    in 3D space. You can step from the body to a system to a structure, use focus mode, reset the camera or the
    scene, and leave back to the world you came from: its query, the selected structure and the tour step are kept.
  - **Tools:** systems discovery, guided spatial tours (including *A journey inside the body*), side-by-side
    comparison at true or matched size, and a spatial check. The check draws on the Challenge Arena bank and leaves
    out questions whose answer names the structure.
  - **Hand gestures** reuse the explorer's tracker and camera-permission flow, and add a calibration step.
  - **AR** is offered only when the browser reports `immersive-ar` support (WebXR in a secure context). Otherwise
    the guide says why it isn't available. AR has not been tested on a real AR device.
- **Library** (`/library`) — MedlinePlus + PubMed search with HUMANX's curated diseases as the local fallback.
- **Journey** (`/tour`, `src/features/anatomy-tour/`) — scroll-driven camera: full body → chest → abdomen → brain → …
  Framing is computed from structure bounding boxes; dragging the model pauses the tour until the next scroll;
  `prefers-reduced-motion` makes the camera jump between chapters instead of animating.
- **Gesture control** (`src/features/gesture-control/`) — MediaPipe Hand Landmarker, on-device.
  Open palm + move = rotate · pinch = select (once per pinch, 900 ms cooldown), hold + move = grab-rotate ·
  two hands apart/together = zoom · closed fist = pause.
  Gestures act only after ~165 ms of a steady pose; each can be switched off individually.
  **Camera privacy:** nothing is requested on load. The panel explains why the camera is needed and that video
  stays on-device (never recorded, stored or uploaded) before *Enable hand tracking* calls `getUserMedia`.
  States: not requested · requesting · granted · denied (with browser-settings steps; never re-prompted) ·
  unavailable · in use · unsupported (no `mediaDevices` or non-HTTPS). Tracks stop on *Disable*, page hide,
  leaving the explorer, a stream granted after leaving, or a track ending on its own. "Camera on" is shown only
  while a stream exists; the preview is hidden unless requested. Mouse/touch controls always remain.
  **Production needs HTTPS** (browsers expose the camera only in secure contexts; `localhost` is allowed).
  Assets are self-hosted in `public/mediapipe/` (Apache-2.0).

3D model: **Z-Anatomy (CC BY-SA 4.0)**, derived from BodyParts3D © DBCLS (CC BY-SA 2.1 JP).
See `ASSETS.md` and `public/models/z-anatomy/LICENSE.txt` for attribution and license terms.

## My learning — accounts, progress and adaptive revision
`/learning`: profile, learning paths, "Next for you" (every suggestion says why), revision schedule, achievements,
activity kept apart from results, history and resume. Every world records what the student does through one call,
`track()` (`src/features/progress/recorder.ts`). XP, streaks, mastery, revision and achievements are **computed** from
those events by published rules (`engine.ts`, shown on the page under "How it's worked out"); nothing is stored as a score.

- **Without accounts** (no Supabase keys): everything works and is kept in this browser; the page says so.
  Older progress that has real dates (explored topics, quizzes, tours, Arena answers) is imported once.
- **With accounts**: sign-in by email link or 6-digit code (no passwords). Events upload in batches; the server
  (`/api/progress/events`) checks each against HUMANX content, derives topic and system itself, refuses future
  timestamps and rate-limits. Row Level Security keeps every row private to its owner. Download (`/api/progress/export`)
  and account deletion (`delete_my_account()`) are on the page. Signing out removes that account's copy from the device.
- **Research Lab activity** (migration `20261224000000_research_activity.sql`, world `research`): `paper_opened`,
  `abstract_reviewed` (45 visible seconds with the abstract), `research_notes_created` (first note on a saved paper),
  `paper_comparison_completed` (30 s with 2–4 papers side by side) and `research_knowledge_check_completed` (every
  reading exercise answered; score). Only HUMANX paper ids are stored (`pmid-…`, `pmc-…`, `ppr-…`, `nbk-…`): never
  titles, DOIs or note text. Reading is activity; the knowledge check is an assessment of reading research and never
  changes anatomy mastery or the anatomy revision queue. A weak check is suggested again a day later.
- **AI tutor**: a short summary (weak topics, due revision, strong topics) is added to a question only when it is about
  studying or about a topic the student keeps getting wrong. Signed in, the server computes it from the stored events.
  Without an AI key, "What should I study next?" is answered from the same rules and labelled as such.

## Classroom — learning anatomy together
`/classroom`: create a session (title, topic, objectives, 1–8 hours) and share its 8-character code, or join one.
In a session the host or presenter controls a shared 3D view: selection, highlights, hidden and isolated structures,
layer, "Bring everyone to …" and step-by-step guided tours. Participants follow while the presenter presents, or look
around on their own. There are notes pinned to structures, live checks from the Arena bank (results are anonymous
totals, shown after the check closes), chat and a question queue, and host moderation (mute, remove, hide a message).
Afterwards, a recap is built only from what was recorded. Classmates see a display name and symbol only.
Needs accounts (below) and the second migration. Design: `docs/phase-8-9-architecture.md` §4.

**Status: the multi-user behaviour has not been tested yet.** It needs a Supabase project and two separately signed-in
browsers.

## Faculty Studio and courses
- `/studio` (faculty only): course library (drafts, published, recently edited), activity counts, and the course
  builder: course → modules → lessons → blocks, with ordering, prerequisites, minutes, objectives and completion rules.
  Blocks open existing HUMANX content only: a structure in 3D (focus, highlight, layer, explanation, references), a
  Living Human simulation, a guided dissection or one dissection layer, a Pathology Lab condition (healthy beside
  affected where the lab has it), a knowledge check (Challenge Arena questions, or the faculty member's own
  multiple-choice questions), AI tutor prompts, and research reading lists (papers picked from a search of the
  research sources, never typed in, and checked again at their source when the course is published). Tabs: Preview (student view, nothing recorded), Assign, Results
  (totals only), Teach (starts a classroom session for one lesson).
- `/courses`: published courses, enrolment (open, or with an enrolment code), and the course player. Answers on
  Arena questions also go into the student's learning record; assignments and enrolled courses appear on My learning.
- Roles live in the database (`staff`). The first administrator is added once in the Supabase SQL editor, after
  they have signed in to HUMANX once:
  ```sql
  insert into public.institutions (name) values ('Your institution') returning id;
  insert into public.staff (user_id, institution_id, role)
    select id, '<institution id from above>', 'admin' from auth.users where email = '<their email>';
  ```
  Administrators then add faculty from the studio.

**Database tests:** `npm test` also runs all the migrations in PGlite (an in-process Postgres, dev dependency)
with stand-ins for Supabase's roles, `auth.users` and `auth.uid()`, and checks the access rules as signed-in users
(`tests/sql.test.ts`). This covers the SQL and Row Level Security, not Supabase itself (sign-in emails, Realtime).

**Status: nothing that needs a real Supabase project has been tested yet** (roles, saving, publishing, enrolment, progress,
assignments, results, classroom link). What was tested: the course model (`tests/courses.test.ts`) and the
course player in preview mode.

## Research Lab
`/research`: published biomedical research beside the 3D body.
- **Sources** (server-side only, no keys needed): Europe PMC (EMBL-EBI) for search, abstracts, open-access full text,
  references and citations; PubMed (NCBI E-utilities) for search and MEDLINE indexing (MeSH, publication types, COI
  statements, retraction and correction notices); NCBI Bookshelf for textbook chapters. Results from both providers
  are merged and deduplicated; either can fail without taking the search down, and the page says which one failed.
  Optional `NCBI_API_KEY` in `.env.local` raises NCBI's limit from 3 to 10 requests a second.
- **Topics** are MeSH headings mapped to HUMANX structures, Pathology Lab conditions and physiological processes.
  A topic search finds papers whose main topic is that heading (PubMed `[majr]`); Europe PMC adds abstracts and
  open-access details. Europe PMC's own `MESH` field also matches concepts text-mined from the abstract, so it is
  used for topics only when PubMed is unavailable, with a note saying the results are looser.
- **Paper reader**: source metadata and abstract, evidence context (indexed design with what it does and doesn't
  tell you, check-tag population, COI, retractions and corrections, no scores), full text only for open-access
  papers under a Creative Commons licence (sections, licence statement; figures left out), references, links to
  the structure in 3D (`/explorer?focus=…&back=…` returns to the same search or paper), notes and passage bookmarks.
- **Compare** up to 4 papers, every cell copied from the source; comparability notes when designs differ.
- **Library**: saved papers, collections by topic or body system, private notes, passages, reading history, recent
  searches and topics. Kept in the browser; with an account it also syncs to `research_library` (own row only).
- **Assistant and exercises** use the AI key (`ANTHROPIC_API_KEY`). Answers keep three bands apart: what the source
  reports (each point must quote the source text, checked on the server; unmatched quotes are shown as unverified),
  a simplified explanation, and AI interpretation. Without a key, nothing is generated and the page says so.
  Exercises built from the record itself (design, abstract sections, retraction) work without a key.

**Status:** searches, records, full text, references, books, the reader, comparison, library, passages, exercises
from the record, Explorer and Pathology Lab links were tested against the live sources. **Not tested:** the AI
assistant and AI exercises (no AI key here), library sync and course reading lists (no Supabase project here).

### Setting up accounts (Supabase)
1. Create a project at supabase.com.
2. In the SQL editor, run every file in `supabase/migrations/` once, in filename order:
   `20261221000000_learning.sql`, `20261221010000_classroom.sql` (classrooms; also adds the tables to Realtime),
   `20261222000000_courses.sql` (Faculty Studio and courses), `20261223000000_research.sql` (Research Lab library),
   `20261224000000_research_activity.sql` (research events in the learning record) and
   `20261225000000_hardening.sql` (Phase 13: answer keys server-side only; see `docs/security-report.md`),
   `20261226000000_room_body.sql` (which body a shared classroom sees).
   The app code expects the hardening migration: without it, course pages answer 502.
3. Authentication → URL configuration: add `http://localhost:3000/auth/callback` (and your production URL's
   `/auth/callback`) to the redirect URLs. Optionally add `{{ .Token }}` to the Magic Link email template so it
   includes the 6-digit code.
4. Add to `.env.local` (never commit it):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable or anon key>
   ```
   Only the public key is used. No service-role key is needed or read anywhere.
   `.env.example` lists every variable. The server checks them at start and logs problems without values.

### Security and operations
See [`docs/security-report.md`](docs/security-report.md) for the audit, what was fixed, and what needs action
outside the code (applying migrations, a shared rate-limit store for several instances, AI spending limits,
testing the deployed site). Every response carries security headers and an `X-Request-Id`, which matches the
server's structured log lines. Behind your own proxy, set `HUMANX_TRUSTED_PROXIES`.

