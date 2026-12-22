# Phases 8 and 9: what exists today and a proposed architecture

Written before any Phase 8 or 9 code, as both briefs ask. Nothing below has been built yet.

## 1. What HUMANX has today

**Backend.** Next.js route handlers only: `/api/tutor` (+ `quiz`, `summary`) call Claude; `/api/medical/*` proxy
MedlinePlus and PubMed. There is **no database, no accounts and no long-running server**. Rate limiting is in memory
per server process. No deployment target is configured in the repository (no `vercel.json`, Dockerfile, etc.).

**Progress.** Each world saves its own record in this browser's localStorage:

| Key | What it holds | Reliable as a progress event? |
|---|---|---|
| `humanx-learning` | topics looked at for ≥ 3 s, lessons (incl. finished guided tours), Intelligence quiz scores, notes, study plan, level | Yes (dwell filter, explicit completion) |
| `humanx-arena` | XP, every run with each answer (right/wrong, question id), badges | Yes: per-question results |
| `humanx-dissection-progress` | structures examined, guide progress, guides completed, answers right/asked | Yes |
| `humanx-pathology-progress` | best score per investigation, tours finished, challenge results | Yes |
| `humanx-conversations` | tutor conversations (session only unless kept) | Only "a session happened" |

Not recorded at all today: Living Human simulations and their quizzes (content has quizzes, completion is never
saved), Immersive Mode spatial checks, and which Explorer structures were selected (only the 3 s topic dwell).

**Reusable pieces.** Topic and structure ids (`src/data/topics.ts`), the sourced notes behind every structure, the
Arena question bank and grader (`bank/`, `engine.ts`, already shared by Immersive Mode), guided tours, the camera
command model (`focus`, `frame`, `orbit` – compact and already serialisable), and the anatomy store's selection,
highlight, hidden and isolated state, which is exactly what a classroom needs to share.

## 2. The decision that needs you

Both phases need things HUMANX does not have: **accounts, a database, and (for the classroom) a real-time
connection**. Next.js route handlers cannot hold WebSocket connections on serverless hosts, so Phase 9 also needs
either a managed real-time service or a long-running server.

### Option A – Supabase (recommended)
Postgres + sign-in + Row Level Security + Realtime in one managed service, with a free tier.
- Phase 8: sign-in (email magic link or passkey); each table readable and writable only by its owner (RLS), so a
  student's record cannot be read by anyone else even if a request is forged.
- Phase 9: every change to a room goes through a Next.js route that checks the caller's role and writes the new
  room state; Supabase Realtime then broadcasts it to the room. The server is the authority; clients only send
  requests. Presence (who is connected) comes from Realtime.
- Works on any host, including serverless. The server-only key stays in `.env.local` / host secrets.
- Trade-offs: student data is held by a third party (EU or US region, your choice); free projects pause after a week
  without use; you create the project and add its keys yourself (I never handle the keys).

### Option B – self-hosted
SQLite or Postgres, Auth.js for sign-in, and a small WebSocket server (`ws`) run next to Next.js in one Node process.
- Full control, no third party, server-authoritative rooms in memory with the database as backup.
- Trade-offs: needs an always-on host (a VPS, Railway, Fly, Render…), backups, and more code to maintain; sign-in by
  email needs an email-sending service; it will not run on Vercel's serverless functions.

### Option C – local only (Phase 8 only)
One unified, versioned learning record in this browser, with export, import and delete.
- No accounts, nothing leaves the device.
- Trade-offs: progress stays in one browser on one device (it does not meet "not only browser state"), and Phase 9
  cannot be built on it.

## 3. Phase 8 data model (any option)

The key idea: **store what happened, compute everything else**. XP, streaks, mastery, the revision queue and
achievements are derived from recorded events, so none of them can be inflated or fabricated, and the rules can
change without migrating data.

- `profiles` – `id` (the account), `display_name` (validated, 2–32 chars), `avatar` (one of a fixed set of
  HUMANX marks, no uploads), `level`, `created_at`.
- `learning_events` – append-only: `id` (made by the client, so a retry is never counted twice), `user_id`, `kind`
  (`explored`, `answered`, `quiz_completed`, `revision_completed`, `tour_completed`, `simulation_completed`,
  `guide_completed`, `investigation_completed`, `pathology_tour_completed`, `tutor_question`), `ref` (a topic,
  question, tour, simulation, guide or condition id the server checks against HUMANX's own lists), `topic` and
  `system` (worked out on the server from `ref`), `correct` (answers only), `score` (0–1, quizzes and assessments
  only), `world`, `at`.
- `resume_points` – one row per unfinished activity (`tour`, `path`) for resuming on another device.
- Achievements are **not stored**: they are computed from events each time, with the event that earned them and
  the evidence in words, so they cannot drift from what was recorded.

*As built (December 2026):* `supabase/migrations/20261221000000_learning.sql`. The engine is
`src/features/progress/engine.ts`, the paths `paths.ts`, validation `events.ts`.

**Adaptive engine (pure functions, unit-tested).**
- Mastery per topic and per system comes from answered questions only, never from time spent.
- A topic is flagged only after at least 3 answers with under 60 % right, or the same question answered wrong twice;
  one wrong answer never flags anything.
- Every recommendation carries its reason in words, for example "5 of your last 8 cardiovascular answers were wrong;
  you last revised it 12 days ago".

**Revision.** A transparent Leitner-style schedule: a correct review moves a topic to a longer interval
(1 → 3 → 7 → 14 → 30 days) and a wrong one moves it back to 1 day. The screen says that this is a schedule, not a
measure of memory.

**Learning paths.** These are built only from content that exists: structures in the model, existing tours,
simulations, dissection guides, pathology investigations and bank questions. A path with too little real content is
left out.

**Data rights.** Data export (JSON) and account deletion remove every row, including events.

## 4. Phase 9 session model (as built, Supabase)

Schema: `supabase/migrations/20261221010000_classroom.sql`. Client model and validation: `src/features/classroom/model.ts`.

- `rooms`: `code` (8 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`), `host_id`, `title`, `topic`, up to 5
  `objectives`, `status` (`active` / `paused` / `ended`), `expires_at` (1–8 hours). At most 3 open rooms per host.
- `room_members`: a snapshot of display name and symbol, `role` (`host`, `presenter`, `participant`), `muted`,
  `removed`, `left_at`. At most 60 members. A removed member cannot rejoin.
- `room_state`: one row per room, `version` plus a JSON state under 16 KB: selected, highlighted, hidden and isolated
  structures, layer, a discrete camera `focus` (`ids` + `seq`), the activity (explore, or tour + step), whether the
  presenter is presenting, and annotations. Annotations point to a structure id only.
- `room_events`: append-only log written by the database functions (created, joined, left, shown, focused, activity,
  annotated, check opened/closed, ended). The recap is built only from it, closed checks and the question queue.
- `room_checks` / `room_answers`: questions from the Arena bank (multiple choice and true/false only). One answer per
  member (primary key). Members see only their own answers. `check_count` returns how many answered while open;
  `check_totals` returns anonymous totals per answer only after the check closes. Grading happens in TypeScript
  with the Arena's own `grade()`.
- `room_chat`: chat and questions, 1–500 characters, at most 6 per minute and one every 2 s per member, muted members
  refused, host can hide; presenter or host can mark questions answered.

**Who writes what.** Members can only `select` (Row Level Security via `is_room_member`). Every write goes through a
`SECURITY DEFINER` function called by a Next.js route with the student's own session (`/api/rooms`,
`/api/rooms/join`, `/api/rooms/[id]`, `/api/rooms/[id]/checks/[check]`, `/api/rooms/[id]/recap`). The route checks the
input against HUMANX content (`readPatch`, `checkQuestion`, `readGiven`); the function checks role, status, expiry,
mute and the version. No service-role key is used.

**Fan-out.** Supabase Realtime `postgres_changes` on the room's rows (filtered by RLS, so non-members receive
nothing) and a presence channel for who is connected (`src/features/classroom/roomStore.ts`).

**Authority and conflicts.**
- A state change names the `version` it was made against; a mismatch is refused as `stale` (HTTP 409) and the client
  reloads the room.
- Clients drop any state whose version is not newer than theirs (duplicates, out-of-order delivery).
- After reconnecting, and every 45 s as a safety net, the client reloads the whole room.
- Only discrete camera commands are shared ("Bring everyone to …", tour steps), never orbiting or zooming. A
  participant can stop following and look around, then follow again.
- If the host leaves, the presenter becomes host. With no presenter the room pauses until the original host rejoins;
  it ends at `expires_at` either way.

**Privacy and retention.** Other members see a display name, symbol, role and what that member posts. No learning
record, email or answers of other students are shared; check results are totals. Classroom answers are not added to
the student's learning record. Rooms (and their chat, answers and log) are deleted 30 days after they end
(`purge_finished_rooms`, run whenever a room is created). No camera or audio is used.

**Testing.** Pure logic is covered by `tests/classroom.test.ts`. The SQL, Realtime and every multi-user behaviour are
untested until they run against a real Supabase project with two separately signed-in browsers.

## 5. Phase 10 courses (as built)

Schema: `supabase/migrations/20261222000000_courses.sql`. Model: `src/features/courses/model.ts`.

- **Roles.** `institutions` and `staff` (`faculty` or `admin` per institution). They are only written by
  `grant_staff` / `revoke_staff` (administrators) or by hand in the SQL editor for the first administrator. The
  browser never supplies a role; `/api/studio/me` only reads it so the interface can hide the studio.
- **Courses.** One row per course with a `draft` document and, once published, a `published` copy. Students read
  only `published` (RLS: `status = 'published'`); the `draft` and `enroll_code` columns are not granted to
  `authenticated` and are read through `course_editor_view`, which checks `can_edit_course` (owner, or an
  administrator of the course's institution, who must still be staff there). Drafts are saved with a version
  number (`stale` on conflict).
- **Content model.** Course → modules → lessons → blocks, stored as JSON and validated by `readCourse` on save, on
  publish and on every read: ids must exist in HUMANX (`ORGANS`, `SIMS`, `SEQUENCES`, dissection layers,
  `DISEASE_PROFILES`, the Arena bank, topics, learning paths), text is clamped, prerequisites can only point to
  earlier lessons. Arena answer keys are always filled from the bank, never taken from the request. A JSON document
  rather than one table per level keeps reordering and publishing atomic; lesson and block ids are stable, so
  progress survives edits.
- **Progress.** `course_progress` rows are written only by `record_course_progress`, which checks enrolment, that
  the lesson and block exist in the published course, attempt limits and a rate limit, and grades answers
  against the published key. Completion, course progress and assignment status are computed from these rows
  (`courseState`, `assignmentStatus`). Blocks that open another world are marked done by the student (HUMANX cannot
  see another tab).
- **Assignments.** Whole course or one lesson, optional due date, "completed" or "every check passed". Inserted and
  deleted under RLS by course editors; read by enrolled students.
- **Analytics.** `course_analytics` returns, to course editors only, rows keyed by a random per-call number instead
  of a user id; the route turns them into totals (`analyticsOf`). Rates need at least 3 students; "no data",
  "not enough data" and a real 0% are shown differently. Question rates use first attempts.
- **Classroom.** `rooms.course_id` / `lesson_id`; `create_course_room` creates the room through `create_room`. In the
  session, the presenter can show each 3D block to everyone and launch the lesson's Arena questions as live checks.
  Questions written by faculty cannot be live checks (the classroom only grades Arena questions).
- **Learning record.** A new world `course` in `learning_events`; Arena answers and finished 3D blocks in a course
  are recorded like answers anywhere else.

**Not built:** per-student rosters for faculty (only totals), co-authors other than institution administrators,
server-side enforcement of lesson prerequisites (the player enforces them), editing a published course's text
without republishing.

## 6. Phase 11 Research Lab (as built)

Server code: `src/lib/research/`. Routes: `src/app/api/research/`. Interface: `src/features/research/`.
Schema: `supabase/migrations/20261223000000_research.sql`.

- **Providers.** Europe PMC REST and NCBI E-utilities (PubMed, Bookshelf), called only from the server through
  `cachedGet`: 9 s timeout, in-memory LRU cache (600 entries; failures are not cached), NCBI throttled to stay under
  its 3 requests a second (10 with `NCBI_API_KEY`), and a per-visitor limit on each route. Browser input is checked
  by `readSearch` and never becomes provider syntax directly.
- **Records.** One `Paper` type for both providers, keeping each provider's fields and attribution. Records of the
  same paper (PMID, else DOI, else title) are merged; a field only one provider has is kept, nothing is filled in.
  PubMed lists carry no abstracts, so Europe PMC's records for those PMIDs are fetched in one request.
- **Topic searches.** Only PubMed's `[majr]` means "main topic". Europe PMC's `MESH:` field matched papers that
  merely mention a heading (1 to 6 of 25 per page were indexed under it when checked on 22 Dec 2026), so it is a
  labelled fallback for when PubMed is down.
- **Full text** is requested only for papers with a PMCID, open access and a `cc` licence (`fullTextAllowed`), parsed
  from JATS into top-level sections with roles; back matter, figures and tables are left out, and the licence
  statement is shown.
- **AI.** `assist` and `exercises` send only the retrieved abstracts (plus a stated limitations section where the
  licence allows) and return structured output. `verify` keeps a "reported" point only if its quote is found in
  that paper's source text (normalised, at least 4 words); the rest are shown as unverified. AI exercises are kept
  only if their quote is found too. Organ ids in answers are filtered to `ORGANS`.
- **Library.** Stored in the browser (`humanx-research`); with an account, one JSON document per user in
  `research_library` (RLS: own row only; object under 512 KB), merged per item by last edit, with tombstones so
  removals survive.
- **Courses.** `research` blocks hold paper ids from the sources; links must point at PubMed, Europe PMC or NCBI.
  Publishing looks each paper up again (`verifyReadingLists`) and replaces its bibliographic fields with the
  source's; a paper no source has blocks publishing, and unreachable sources postpone it.

**Not built:** sample size as a field (no source has one; it stays in the abstract), learning-record events for
research exercises, faculty-curated research assignments beyond reading lists, PDF handling.
