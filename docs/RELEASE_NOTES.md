# HUMANX release notes

## Unreleased — two bodies (23 December 2026)

- **Female and male bodies** in every 3D world, with a switch in the top bar that remembers the choice. Links, tours, lessons and questions
  open the body that has the structure they need.
- **Reproductive anatomy** for both, with two guided dissections, two tours and new Arena questions.
- **Compare bodies** (`/compare`): side by side at the same scale.
- **Fixed:** left-side bones and muscles of the male model were inside out; guided dissections opened by a link did not move the camera; the
  hand-tracking panel covered the model credit.
- **Recovery:** a failed model can be loaded again without reloading the page. Only one body is kept in memory.
- **Database:** apply `20261226000000_room_body.sql` before changing bodies in a shared classroom.
- Status and limits: [`ANATOMY_INTEGRATION_REPORT.md`](ANATOMY_INTEGRATION_REPORT.md).

## 1.0.0-rc.1 — 22 December 2026

First release candidate. It brings together everything built so far as one platform. "Release candidate"
because the account features have not yet been tested against a real Supabase project (see
[`v1-release-report.md`](v1-release-report.md)).

### Worlds
- **World Hub** with a one-time cinematic opening (skippable, silent by default, reduced-motion title card).
- **Body Explorer** on the Z-Anatomy model (45 structures, 11 systems): select, isolate, hide, layers, labels,
  inspector with cross-world links, guided tour, hand gestures (on-device MediaPipe), and a scroll-driven **Journey**.
- **Living Human**: heartbeat, circulation, breathing, neural signals and muscle contraction simulations with
  live readouts, all labelled as simplified educational simulations.
- **Dissection Lab**: layer-by-layer dissection, exploded view and cross-sections, guided sequences and questions.
- **Pathology Lab**: conditions with healthy and affected views, MedlinePlus content and PubMed reviews.
- **HUMANX Intelligence**: a tutor grounded in HUMANX's sourced content, using the structure, condition or
  simulation on screen. It can suggest actions from a fixed, validated list. Without an AI key it runs in a
  labelled demo mode.
- **Challenge Arena**: seven modes on one tested question bank, XP and achievements from published rules.
- **Immersive Mode**: full-screen spatial exploration, tours, comparison and spatial checks; AR where supported.
- **Research Lab**: Europe PMC, PubMed and NCBI Bookshelf. The paper reader shows evidence context, open-access
  full text, comparison, a library with private notes, and exercises.
- **My learning**: learning paths, recommendations that say why, revision, achievements, research activity,
  export and account deletion.
- **Classroom, Courses and Faculty Studio**: shared sessions, faculty-built courses with server-side grading.
  These need accounts.

### Polish in this release (Phase 14)
- **Phones:**
  - Body Explorer now puts the 3D body first, with the inspector and systems list below. Before, it squeezed
    the desktop layout and left no room for the model.
  - The top bar has a world menu on phones.
  - Living Human labels stay inside the screen.
  - The Journey's scroll story no longer leaves an empty gap.
  - Hints say "tap" on touch screens.
- **Laptops:** the navigation shows the worlds that fit and puts the rest under "More". At 1280 px, Library,
  Research, Courses and Classroom used to scroll out of sight.
- **Recovery:** a branded 404 page with a way back, an error page with "Try again", `/pathology` now leads to the
  Pathology Lab, and a favicon.
- **Accessibility:**
  - A "Skip to content" link.
  - Larger touch targets for dissection layers and the hand-tracking panel.
  - Theme colour and share metadata.
  - Account-only screens now tell students what still works, instead of pointing them to the README.
- **Performance:**
  - The tutor panel's code loads the first time it opens.
  - The anatomy model, MediaPipe files and textures are cached for a day instead of being checked on every visit.

### Security and reliability (Phase 13)
- Course answer keys never reach students; explanations come only after answering.
- Long histories are read in full, past Supabase's 1000-row limit.
- Proxy-aware rate limits, security headers, request ids and structured logs that never include secrets.
- A complete data export, environment checks, and safer request handling.
- Full details: [`security-report.md`](security-report.md).

### Release preparation
- New guides: [`DEPLOYMENT.md`](DEPLOYMENT.md) (Vercel or any Node host, Supabase production settings, live checklist,
  backups, rollback) and [`DEMO.md`](DEMO.md) (demo script and fallback plan). Status in
  [`RELEASE_REPORT.md`](RELEASE_REPORT.md).
- `package.json` declares Node 22.18 or newer.
- `npm run typecheck` is now non-incremental.

### Upgrading an existing Supabase project
Run any migrations in `supabase/migrations/` you haven't run yet, in filename order. `20261224000000_research_activity.sql`
and `20261225000000_hardening.sql` are new; the app expects the hardening migration.
