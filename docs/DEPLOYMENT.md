# Deploying HUMANX

HUMANX is one Next.js application. The pages, the API routes (`src/app/api`) and the 3D assets deploy together,
so there is no separate backend to host. Accounts are optional and use Supabase.

**Status on 22 December 2026:** no hosting platform is connected to this repository yet, and no Supabase project
exists for it. The steps below are what a first deployment needs. Nothing here has been run against a live host.

## 0. Before you start

- Commit the release and push it to GitHub. Hosts build from the repository, not from your computer.
- Never set `HUMANX_DIST_DIR` on a host. It exists only to work around OneDrive locking `.next` on Windows.
- Decide the launch mode:
  - **Guest mode (recommended for the first release):** no Supabase variables. Every world works, and progress
    stays in each browser.
  - **Accounts mode:** follow §3, then run every check in §5 before announcing it.

## 1. Hosting: Vercel (recommended)

Vercel needs no configuration file for Next.js, it serves HTTPS automatically, and HUMANX already reads Vercel's
client-IP header for rate limits.

1. Go to vercel.com → *Add New Project* → import `iamaditisingh04-png/HUMANX`.
2. Framework: Next.js (detected). Leave the build command (`next build`) and the output setting as they are.
3. Node.js version: 22 or 24 (Project Settings → General). `package.json` requires 22.18 or newer.
4. Environment variables (Project Settings → Environment Variables), all optional:

   | Variable | Value | Notes |
   |---|---|---|
   | `ANTHROPIC_API_KEY` | from console.anthropic.com | Server only. Without it, the tutor runs in its labelled demo mode. |
   | `NCBI_API_KEY` | from your NCBI account | Server only. Raises NCBI's rate limit. |
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://<project>.supabase.co` | Accounts mode only |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the publishable (anon) key | Accounts mode only. Public by design; RLS protects the data. |

   Never add a Supabase service-role key. HUMANX does not use one.
5. Deploy. Vercel gives a `https://<project>.vercel.app` URL; a custom domain can be added under *Domains*, and
   HTTPS is issued automatically.

**Another Node host** (Render, Railway, a VPS):
- Commands: `npm ci && npm run build`, then `npm start`. The app listens on `PORT`, or 3000 by default.
- Put it behind an HTTPS reverse proxy.
- Set `HUMANX_TRUSTED_PROXIES` to the number of proxies in front of the app (usually `1`), so that rate limits
  see real visitor IPs.

## 2. What needs no configuration

- **API base URL:** pages call `/api/...` on their own origin, so no base URL needs setting.
- **CORS:** none is needed, and none is enabled. Other sites cannot call the API from a browser, and the AI
  routes also check the `Origin` header.
- **Security headers:** sent by `next.config.ts` on every response (HSTS, frame denial, no sniffing, referrer
  policy, permissions policy, a restrictive CSP baseline), along with an `X-Request-Id`.
- **Caching:** the anatomy model and MediaPipe files are cached for a day. Next.js content-hashes and caches its
  own scripts.

## 3. Supabase (accounts mode only)

1. Create a project at supabase.com (a paid plan if you need daily backups and point-in-time recovery; see §6).
2. SQL editor: run each file in `supabase/migrations/` **once, in filename order**:

   | # | File | What it does |
   |---|---|---|
   | 1 | `20261221000000_learning.sql` | Profiles, learning events, account deletion |
   | 2 | `20261221010000_classroom.sql` | Classroom tables, functions, Realtime publication |
   | 3 | `20261222000000_courses.sql` | Institutions, staff roles, courses, enrolment, progress |
   | 4 | `20261223000000_research.sql` | Research library sync |
   | 5 | `20261224000000_research_activity.sql` | Research events in the learning record |
   | 6 | `20261225000000_hardening.sql` | Answer keys server-side only, course feedback, membership policy |
   | 7 | `20261226000000_room_body.sql` | Shared classrooms: the female or male body everyone sees. Replaces one function; no table or row changes |

   Review (December 2026):
   - Nothing drops a table or column, and nothing truncates.
   - The constraint changes replace each check with a wider one, so existing rows stay valid.
   - The only `delete` statements are inside functions, limited to the caller's own rows or to classrooms that
     ended over 30 days ago.
   - Every table has row-level security.
   - The tests (`tests/sql.test.ts`) run all seven migrations in order on Postgres (PGlite) and check access as
     different signed-in users.

   The files are not written to be re-run: a second run stops at the first `create table` without changing data.
3. Authentication → URL configuration:
   - Site URL: your production URL.
   - Redirect URLs: `https://<your domain>/auth/callback`, plus `http://localhost:3000/auth/callback` for local
     development. HUMANX builds the link from the page's own origin, so each domain you use must be listed here.
4. Authentication → Email templates: optionally add `{{ .Token }}` to the Magic Link template, so the email also
   carries the 6-digit code.
5. Authentication → SMTP: Supabase's built-in email sender is limited to a few messages an hour. Configure your
   own SMTP provider before inviting real users.
6. The first administrator: see "Faculty Studio and courses" in the README.

## 4. AI cost controls

If `ANTHROPIC_API_KEY` is set:
- Set a monthly spending limit in the Anthropic console.
- HUMANX allows 12 tutor requests a minute per visitor and 240 a minute per server process.
- These counts are kept in memory per instance. On a host that runs many instances, the totals are higher; the
  security report explains how to add a shared store.

## 5. Checks after every deployment

Run these against the live URL, not localhost. Record the results in `docs/RELEASE_REPORT.md`.

- [ ] `https://` loads and `http://` redirects to it.
- [ ] `curl -I https://<domain>/` shows `strict-transport-security`, `x-frame-options: DENY` and `x-request-id`.
- [ ] `https://<domain>/nope` returns the HUMANX 404 page with status 404.
- [ ] The hub's intro plays, and *Skip intro* works.
- [ ] The Explorer loads the Z-Anatomy model (not the placeholder notice), and a structure can be selected.
- [ ] Living Human, Dissection and Pathology each load their 3D scene.
- [ ] The tutor answers. In demo mode the answer is labelled *Demo, not AI*; with a key, it shows *Live AI*.
- [ ] Library and Research Lab searches return results (they need outbound internet from the host).
- [ ] An Arena answer appears in My learning after a reload.
- [ ] Hand gestures: the camera permission prompt appears (this needs HTTPS).
- [ ] **Accounts mode:**
  - sign in by email link and by code;
  - progress appears on a second device;
  - data export downloads;
  - account deletion works;
  - a faculty member publishes a course, and a student enrols and completes it;
  - a classroom works with two people in separate browsers;
  - a signed-out request to `/api/progress/export` returns 401.

## 6. Backups and recovery

- **Code:** every deployment is a git commit. Vercel keeps previous deployments.
- **Database:**
  - Supabase's paid plans take daily backups and offer point-in-time recovery; the free plan does not.
  - Before applying migrations to a project that already holds real data, take a manual backup:
    `pg_dump` with the connection string from Project Settings → Database.

## 7. Rollback

1. **App:** Vercel → Deployments → pick the last good deployment → *Promote to Production* (instant). On another
   host, redeploy the previous git tag.
2. **Configuration:** removing the Supabase variables and redeploying returns HUMANX to guest mode. Students keep
   their in-browser progress; nothing is deleted on the server.
3. **Database:** the migrations only add things, so the previous app version keeps working with the newer schema,
   with one exception. App versions before Phase 13 read `courses.published` directly, which the hardening
   migration revokes. Rolling back past Phase 13 therefore needs accounts turned off, or a restore from the
   backup taken before migrating. Never reset a production database to roll back.
