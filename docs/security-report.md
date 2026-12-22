# HUMANX — Phase 13 security and reliability report

Audit date: 22 December 2026. Scope: the code in this repository (API routes, Supabase migrations and RLS,
proxy, configuration, dependencies). **The deployed site and the live Supabase project were not tested:**
everything below was verified locally (TypeScript, unit tests, SQL tests against PGlite, a production build,
and a dev server in a browser). No secret values appear in this report.

Severity: **Critical**: exploitable now, severe harm · **High**: real exposure or data loss · **Medium**: weakness
that needs a condition or yields limited harm · **Low**: hardening or hygiene.

## 1. Summary

| # | Finding | Severity | Status |
|---|---------|----------|--------|
| 1 | Course answer keys and explanations readable by any signed-in user | High | Fixed (needs migration applied) |
| 2 | Lists silently cut at Supabase's 1000-row limit (progress, export, course progress, tutor summary) | High | Fixed |
| 3 | Code-only course content readable without the enrolment code | Medium | Fixed (needs migration applied) |
| 4 | Rate limits keyed on a client-controlled header | Medium | Fixed in code; deployment must name its proxy (see 5.2) |
| 5 | Medical lookup routes had no per-visitor limit | Medium | Fixed |
| 6 | No security headers | Medium | Fixed |
| 7 | Data export missed most stored data | Medium | Fixed (one part needs migration applied) |
| 8 | All rate limits live in one server process's memory | Medium | Partly: process-wide AI ceiling added; a shared store is external work |
| 9 | Limit maps were wiped for everyone when full | Low | Fixed |
| 10 | Request bodies read fully before the size check | Low | Fixed |
| 11 | Finishing a course block twice stored two rows | Low | Fixed (needs migration applied) |
| 12 | No environment validation or `.env.example` | Low | Fixed |
| 13 | No request ids or structured logs | Low | Fixed |
| 14 | One failed upstream request failed the search, no retry | Low | Fixed (one retry, idempotent GETs only) |
| 15 | Room/enrolment codes come from Postgres `random()` | Low | Open (accepted, see 5.4) |
| 16 | `research_library` policies call `auth.uid()` per row; library is last-write-wins | Low | Open |

No Critical finding. Checked and found sound (no change): no service-role key anywhere; `ANTHROPIC_API_KEY`
and `NCBI_API_KEY` are server-only; no env file is tracked in git; RLS is on for every table and `anon` is revoked;
roles come from the `staff` table, never the browser; classroom and course writes go only through
`SECURITY DEFINER` functions with an empty `search_path`; same-origin check on every state-changing route;
AI prompts treat sources as data and AI actions are checked against a fixed list; the tutor's learning record
comes from the caller's own rows; gesture control stores no camera frames; `delete_my_account` cascades;
`npm audit`: 0 vulnerabilities.

## 2. Findings and remediation

### 1. Course answer keys exposed — High
**Evidence.** `courses.published` (the full course document, including each custom question's `answer` and
`explain`) was column-granted to `authenticated`, and `GET /api/courses/[id]` returned it to any signed-in user.
A student could read every answer before attempting a check, by calling the API or PostgREST directly.
**Fix.** Migration `20261225000000_hardening.sql`:
- revokes `select` on `courses.published` from `authenticated` (other columns are re-granted unchanged);
- adds `student_courses(p_ids)`, which returns the published document with every question's `answer` and
  `explain` removed (helper `_course_for_student`, not callable by users);
- adds `course_feedback(course, block, question)`, which returns an explanation only to an enrolled student who
  has answered that question right or used up the attempts.

Grading was already done in the database (`record_course_progress`). The routes now use `student_courses`, and
the course player shows the explanation returned after answering (`src/lib/courses/server.ts`,
`src/app/api/courses/**`, `CoursePlayer.tsx`, `CoursePage.tsx`; `readCourse(doc, "hidden")` accepts questions
without keys). Tests: `tests/sql.test.ts` ("publishing makes it visible…", "progress is checked…") and
`tests/hardening.test.ts`.

### 2. 1000-row cap — High (reliability, data loss on new devices)
**Evidence.** Supabase's API returns at most 1000 rows per request by default (Max rows), whatever `.limit()`
asks for. `GET /api/progress/events` asked for 5000 and reported `truncated: false` at 1000. The client
*replaces* its copy with that answer, so a student with more than 1000 events saw an incomplete history on a new
device. The same cap cut the export, course progress (asked for 20000 and 5000) and the tutor's summary (2000).
**Fix.** `src/lib/supabase/pages.ts` `readAll()` reads in pages of 1000 with a stable order and reports
`truncated` honestly. It is used in all four places; the progress read limit is now 20000. Test:
`tests/hardening.test.ts` ("long lists are read page by page…").

### 3. Code-only courses readable without the code — Medium
**Evidence.** The enrolment code gated only `enroll()`. The published document, and so every lesson, was
readable by anyone signed in.
**Fix.** `student_courses` returns only the outline (titles, lesson list, no blocks) to students who are not
enrolled, unless the course is open or they can edit it (`full_content` column). SQL test included.

### 4. Spoofable rate-limit key — Medium
**Evidence.** The AI and research limits keyed on the first `X-Forwarded-For` entry. A client can send any value
there, and Next.js keeps a client-supplied header (`base-server.js`: `x-forwarded-for ??= socket address`).
Changing the header gave a fresh limit, and the AI limit is a cost control.
**Fix.** `src/lib/server/limits.ts` `clientKey()`:
- on Vercel, it trusts `X-Real-IP`, which the platform sets;
- with `HUMANX_TRUSTED_PROXIES=n`, it takes the n-th entry from the right;
- otherwise, it takes the right-most entry.

A server reached directly, with no proxy, still can't tell clients apart reliably, so a process-wide ceiling now
backs the AI routes (240 requests a minute; per visitor still 12). Verified live: 41 medical lookups gave 40
answers and then 429, and a forged header did not help when a proxy is configured.

### 5. Medical routes unlimited — Medium
**Fix.** `medicalLimit()` allows 40 lookups a minute per visitor on `/api/medical/{topics,research,condition}`.

### 6. No security headers — Medium
**Fix.** `next.config.ts` sends these on every response:
- `Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy`: camera allowed for HUMANX itself only, for gestures; microphone, location and payment off
- `Cross-Origin-Opener-Policy: same-origin`
- HSTS in production
- the `X-Powered-By` header is removed

A script-restricting CSP is **not** set: it would need nonces for Next.js's inline bootstrap, three.js and
MediaPipe's WebAssembly, and would risk breaking the 3D worlds. Verified: headers present, and the browser
refused to frame the site.

### 7. Incomplete export — Medium
**Fix.** `GET /api/progress/export` now includes:
- profile, all learning events and resume points
- the research library, with notes
- course enrolments and progress
- faculty roles
- the student's own classroom memberships, chat messages and live-check answers

Long lists are paginated, and the response is `no-store`. The migration adds an "own memberships" read policy:
before it, a student could not read memberships for sessions they had left.

### 8. In-memory limits — Medium (external)
Each server instance counts separately, so N instances allow N× the limit. Fixing this properly needs a shared
store (for example Upstash Redis or a Supabase table). That is new infrastructure and a dependency, so it is left
as an operator decision. The process-wide AI ceiling and a provider spending limit are the backstops.

### 9–14. Low findings, fixed
- **Limiter flush:** a full map was cleared for everyone. Now only the oldest key is dropped (`windowLimiter`).
- **Bodies:** `src/lib/server/body.ts` checks `Content-Length`, then stops reading once the stream passes the
  limit. Used by tutor, rooms, courses, progress, resume and library routes.
- **Duplicate `block_done`:** `record_course_progress` now records a finished block once.
- **Environment:**
  - `src/lib/env.ts` and `src/instrumentation.ts` check variables at start and log problems in words, never
    values. They catch a secret or service-role key in a public variable, a server key named `NEXT_PUBLIC_*`,
    and malformed URLs and keys.
  - `.env.example` holds placeholders only; `.gitignore` excludes `.env*` but keeps `.env.example`.
- **Observability:**
  - `src/proxy.ts` gives every request an `X-Request-Id` (it keeps a well-formed incoming one) and returns it
    in the response.
  - `src/lib/server/log.ts` writes one JSON line per event in production. It redacts fields named like
    passwords, tokens, keys, cookies, emails, notes or answers, and strips key- and JWT-shaped strings.
  - `onRequestError` logs unhandled server errors with the request id and route, and no body or cookies.
  - All route error paths use it.
- **Retries:** research fetches retry once after 600 ms, only on a dropped connection, 429 or 5xx. Timeouts
  are not retried (the student has already waited 9 s), and non-GET requests never are.

### 15–16. Low findings, open
- **Codes use `random()`.** Codes are 8 characters from 32 symbols (about 40 bits) and enrolment is
  rate-limited per user. Room codes expire within 8 hours. Guessing is impractical at these limits; switching to
  `gen_random_bytes` (pgcrypto) is a small future change.
- **`research_library`.** The policies use `auth.uid()` rather than `(select auth.uid())`, which matters only at
  scale because it is one row per user. Two devices editing notes at once keep the last save.

## 3. Database changes
`supabase/migrations/20261225000000_hardening.sql`: additive and non-destructive. No table, column or row is
dropped or rewritten.

| Change | Kind |
|---|---|
| `_course_for_student(jsonb, boolean)` | new function, `execute` revoked from everyone |
| `student_courses(uuid[])` | new `SECURITY DEFINER` function, `search_path = ''`, granted to `authenticated` |
| `course_feedback(uuid, text, text)` | new `SECURITY DEFINER` function, same settings |
| `courses`: column `published` | `select` revoked from `authenticated`; other columns re-granted unchanged |
| `record_course_progress` | replaced: same checks and grading, `block_done` recorded once |
| `room_members` policy "own memberships" | new select policy, own rows only |

**It must be applied to the Supabase project** (SQL editor, after the earlier migrations). The new app code calls
`student_courses`, so course pages answer 502 until it is. The migration was run here only against PGlite in
tests, not against the live project.

## 4. API changes
- `/api/courses`, `/api/courses/mine`, `/api/courses/[id]`:
  - documents arrive without answers or explanations;
  - `[id]` adds `full`;
  - POST progress returns `{ correct, explain }`;
  - failures return 502 instead of partial data.
- `/api/progress/events` GET is paginated (up to 20000), and `truncated` is now accurate.
- `/api/progress/export` adds 8 sections and sends `Cache-Control: no-store`.
- `/api/medical/*` can now answer 429.
- Every route returns `X-Request-Id`. Oversized bodies return 413 before they are read whole.

## 5. Authentication and authorisation
No change to sign-in, which uses Supabase magic link and OTP through `@supabase/ssr` cookies. Sessions are
verified with `getClaims` in the proxy and in every route, and data access runs as the user under RLS. Roles
still come only from the database.

**5.2 Deployment requirement:** on a host other than Vercel, put HUMANX behind a reverse proxy and set
`HUMANX_TRUSTED_PROXIES`.

## 6. Performance
Measured, not assumed:
- Moving between worlds through the top bar is client-side navigation. The 3D model was requested once and
  served from cache (300 bytes), so there was no reload to fix.
- Paging adds one request per 1000 rows, only for students with that much history.
- No 3D, rendering or asset changes were made.

## 7. Dependencies
`npm audit`: 0 vulnerabilities. Every dependency is in use. No packages were added, removed or upgraded, in
line with the instruction not to upgrade blindly.

## 8. Tests and verification (local)
- `npx tsc --noEmit --incremental false`: clean.
- `npm test`: **165 / 165 pass**.
  - New `tests/hardening.test.ts` covers the proxy-aware client key, the limiter, body limits, pagination,
    environment checks without values, log redaction and the student course copy.
  - `tests/sql.test.ts` runs every migration on PGlite and gains RLS and authorisation assertions:
    - `published` is refused to students;
    - `student_courses` carries no answer key, and gives only an outline before enrolment;
    - the helper is not callable;
    - `course_feedback` stays empty before answering and for non-enrolled users;
    - `block_done` is recorded once.
- `npm run build`: passes. It was built into `HUMANX_DIST_DIR=.next-verify`, because OneDrive locks files in
  `.next` on this machine. The default output folder is still `.next`.
- Live dev server checks:
  - security headers are present and the site refuses framing;
  - request ids are kept or replaced as designed;
  - the medical limit answers 429 on the 41st lookup;
  - a cross-origin POST is refused;
  - course API without accounts answers 503 with a plain message;
  - Explorer, Living Human, Dissection, Pathology, Arena, Research, My learning and Studio load, and the 3D
    worlds render.
- Not verified: anything with a real Supabase project or AI key, because neither is configured here.
- A "Maximum update depth exceeded" error appeared once in the browser console during an earlier page load. It
  did not reproduce on fresh loads of any world, and its cause is unknown.

## 9. Action needed outside the code
1. **Apply** `20261225000000_hardening.sql` (and `20261224000000_research_activity.sql` if not yet applied) in
   the Supabase SQL editor, then sign in as a student and check that a course plays and explains answers.
2. **Set a monthly spending limit** with the AI provider. It is the only hard cap on AI cost across instances.
3. **Several server instances?** Add a shared rate-limit store, or accept N× limits.
4. **Self-hosting?** Run behind a reverse proxy and set `HUMANX_TRUSTED_PROXIES`.
5. **Test the deployed site:**
   - check the headers with `curl -I`;
   - confirm `select published from courses` is refused for a student JWT;
   - check that the export downloads;
   - review the Supabase Auth settings: redirect URLs, OTP expiry and email rate limits.
6. Optionally lower Supabase's Max rows; the app no longer depends on its value.

## 10. Remaining risks
- Per-visitor limits are per instance and depend on correct proxy configuration.
- There is no script-restricting CSP, so an XSS bug would not be contained by the browser. React escapes
  output, and the code uses no `dangerouslySetInnerHTML` or `innerHTML`.
- Course and enrolment codes are not CSPRNG-generated (Low).
- The research library is last-write-wins across devices.
- Production security has not been verified on the deployed environment.
