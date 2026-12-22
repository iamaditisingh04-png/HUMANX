# HUMANX v1.0 release-readiness report

Date: 22 December 2026 · Version: 1.0.0-rc.1 · Tested on: a local production build (`next build` and `next start`)
in Chromium on Windows, at desktop (1280×800), tablet (768×1024) and phone (375×812) sizes. There was no Supabase
project and no AI key. The deployed site was not tested.

**Statuses used**
- **Complete and verified:** exercised end to end in this phase, or earlier and re-checked now.
- **Implemented but needs further testing:** built and covered by automated tests, but its real dependency
  (Supabase, a live AI key, AR hardware, several people at once) was not available here.
- **Partially implemented:** works, but with a known gap.
- **Not implemented.**

## 1. Verdict

**HUMANX v1.0 is ready to release as a guest-mode learning platform. It is not yet verified for production
with accounts.**

Everything a student can do without signing in works, and was walked through on a production build. That covers
the hub, Explorer, Journey, Living Human, Dissection, Pathology, the tutor in demo mode, the Arena, Immersive
Mode, the Library, the Research Lab and My learning. The build, type check, 165 automated tests and `npm audit`
all pass, and no console errors appeared.

Accounts, classrooms, courses, Faculty Studio, library sync and live AI are built and tested against a local
Postgres. They have not run against a real Supabase project or a live AI key. Until the blockers in §11 are
cleared, release with accounts turned off, or call those features a beta.

## 2. Feature status

| Feature | Status | Evidence / gap |
|---|---|---|
| World Hub, cinematic opening | Complete and verified | Loads, intro skips, reduced-motion card; phone caption fixed |
| Body Explorer (select, isolate, hide, layers, labels, inspector) | Complete and verified | Heart selected, isolated and labelled on the production build; phone layout rebuilt |
| Guided tour, Journey | Complete and verified | Journey scroll story checked on phone and desktop |
| Hand gestures | Implemented but needs further testing | Permission flow verified earlier; not re-tested with a camera this phase |
| Living Human | Complete and verified | Simulations run; edge labels now stay on screen |
| Dissection Lab | Complete and verified | Tools present and working; larger touch targets |
| Pathology Lab | Complete and verified | Conditions list, filters, 3D highlights; `/pathology` redirect added |
| HUMANX Intelligence, demo mode | Complete and verified | Sourced answer for "How does breathing work?"; honest fallback for uncovered topics |
| HUMANX Intelligence, live AI | Implemented but needs further testing | No AI key here; route tests mock the model |
| Challenge Arena | Complete and verified | Daily round answered, scored and recorded |
| Immersive Mode | Complete and verified | Loads, keyboard and touch controls |
| AR | Implemented but needs further testing | Only offered where WebXR reports support; no AR device tested |
| Medical Library | Complete and verified | Searches MedlinePlus and PubMed, with a curated fallback |
| Research Lab (search, reader, compare, library) | Complete and verified | Tested against live sources earlier; page re-checked now |
| Research assistant and AI exercises | Implemented but needs further testing | No AI key |
| My learning, browser mode | Complete and verified | Explorer visit and Arena answer appeared in history, XP, streak, revision and achievements |
| Accounts, sign-in, sync, export, deletion | Implemented but needs further testing | SQL and RLS tests in PGlite; no real Supabase |
| Classroom (multi-user) | Implemented but needs further testing | Never run with two people; gate screen verified |
| Courses, Faculty Studio | Implemented but needs further testing | Course model and SQL tests; gate screens verified |
| Leaderboards, real-time multiplayer beyond classroom | Not implemented | Intentionally out of scope |
| Pathological 3D models | Not implemented | Pathology highlights normal anatomy beside labelled schematics |

## 3. World review

Each world states its purpose in its header and opens with a real action. Every world can get back to the hub
(the HUMANX mark, and now the phone menu). Account-only worlds say what still works without an account.
`src/data/worlds.ts` labels each world Available, Needs setup, Partial or Planned, and the hub shows those labels.

## 4. Visual design

The theme tokens already match the v1.0 palette (Obsidian #080D14 through Secondary Text #A4B4C0), so no colours
changed. Contrast was checked: body and secondary text are at least 5.6:1, and the one 2.8:1 use is a decorative
divider. Added in this phase:
- an app icon (`src/app/icon.svg`);
- theme colour and share metadata;
- branded 404 and error screens.

## 5. Motion and interaction

- **Reduced motion:** framer-motion follows the system setting (`MotionConfig reducedMotion="user"`). The 3D
  camera, labels, particles and simulations each check `prefersReducedMotion`. The intro becomes a still title card.
- **Keyboard:** "Skip to content" is the first tab stop, and focus is visible everywhere (a 1.6 px cyan outline).
  Esc closes panels.
- **Touch:** hints change to tap and pinch on touch screens, and small controls were enlarged.

## 6. 3D

All worlds share one model: Z-Anatomy, 5.5 MB, meshopt-compressed and quantised. It loaded in about 70 ms from a
local cache on the production build. It is now cached for a day instead of being revalidated on every visit.
Selection, isolation, labels, layers and camera framing worked. If the model fails to load, the placeholder is used
and the page says so.

## 7. AI and learning

- **Tutor context:** the tutor follows the screen (it reported "Viewing Heart" in the Explorer).
- **Demo mode:** labelled *Demo, not AI*. It cites its sources, and says so plainly when it has no content.
- **Actions:** the tutor can suggest only validated actions.
- **Learning record:** activity from each world goes into one record. XP, mastery, revision and achievements are
  computed by published rules.

This phase also fixed a confusing mismatch: the Arena's own game XP (with bonuses) differs from learning XP, and
both "How XP works" sections now explain why the totals differ.

## 8. Student and faculty journeys

- **Student, guest:** explore a structure, play the Arena, then open My learning. Verified, with
  recommendations explaining why.
- **Student, signed in:** sync, courses, classroom. Not verifiable here.
- **Faculty:** studio, course builder, publishing, results. Not verifiable here. The gate screens are correct
  and don't expose any course data.

## 9. Responsive design and accessibility

Fixed this phase:
- **Phone:**
  - Explorer layout: body first, panels below.
  - Top bar: world menu.
  - Hub caption clipping, Living Human edge labels, the Journey gap, My learning stat labels, Dissection touch
    targets.
- **Laptop:** at 1280 px the top bar hid four worlds. A width-aware menu now puts the overflow under "More".
- **Audit:** an automated check on every page at 375 px found no horizontal overflow, unnamed controls or broken
  text after the fixes.

Not done: a full screen-reader pass with NVDA or VoiceOver.

## 10. Performance

Measured on the production build, compressed transfer:

| Page | JavaScript | Load event |
|---|---|---|
| `/library` (no 3D) | ~400 KB before load, 465 KB total | 0.56 s |
| `/explorer` | ~1.0 MB (includes three.js) | 0.18 s from cache, plus the 4.6 MB model |

- **Tutor:** its code now loads on first open instead of on every page.
- **three.js:** loads only on 3D pages or after the page has loaded.
- **Remaining cost:** about 100 KB of HUMANX's written content loads on every page, because the learning record
  validates activity against it. Splitting that is the next optimisation, and it is not a blocker.

These timings are from a local server, not a real network.

## 11. Blockers before production with accounts

1. **Migrations:** apply all six migrations to the Supabase project, `20261225000000_hardening.sql` included.
   Course pages answer 502 without it.
2. **Deployed-site tests** (not done):
   - sign-in by link and by code;
   - sync between two devices;
   - data export and account deletion;
   - creating, publishing, enrolling in and completing a course;
   - a classroom with at least two people in separate browsers;
   - security headers and `X-Request-Id` on the deployed domain.
3. **AI limits:** if `ANTHROPIC_API_KEY` is set, set a spending limit with the provider. Rate limits are per
   instance and in memory.
4. **HTTPS:** required on the production domain for the camera (gestures) and WebXR.

None of these block a guest-only release.

## 12. Known limitations

- The anatomy is a simplified educational model with 45 structures. HUMANX is not a clinical tool.
- No pathological 3D models exist.
- AR has not been tested on a device.
- Rate limits are per server instance.
- A "Maximum update depth exceeded" error was seen once in the Research Lab paper reader during development. It
  could not be reproduced (saving, notes and blur were all tried) and was not seen again.
- A Windows/OneDrive build quirk needs `HUMANX_DIST_DIR` (see the README).

## Checks run

- `npm run typecheck`: clean.
- `npm test`: 165 of 165 pass (unit, route and database tests; the database tests run all migrations in PGlite).
- `next build`: passes.
- `npm audit`: 0 vulnerabilities.
- **Production server:**
  - security headers and request id present;
  - 404 page returns 404;
  - `/pathology` returns 307 to `/diseases`;
  - the model is served with the new cache header;
  - every world loaded with no console errors.
