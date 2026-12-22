# HUMANX integration inventory (Phase 12)

Taken from the code on 22 Dec 2026, before the Phase 12 changes. "Tested" means exercised in a browser or by
`npm test` during development; it does not mean tested with real accounts unless stated.

## 1. Features and their real state

| Experience | Route | State | Notes |
|---|---|---|---|
| Cinematic intro | `/` (first visit) | Implemented | Skippable; respects reduced motion. |
| World Hub | `/` | Implemented | Lists 7 worlds from `src/data/worlds.ts`. Research Lab, Classroom and Courses were **not listed**. Copy said "Seven worlds". |
| Body Explorer | `/explorer` | Implemented | Deep links `focus`, `highlight`, `layer`, `tour`, `step`, `tutor`, `gestures`, `back` (research only). |
| Guided journey | `/tour` | Implemented | Scroll-driven journey (`anatomy-tour`), separate from guided tours (`tour-guide`). |
| Living Human | `/living` | Implemented | 5 simulations; deep link `sim`. Simplified models, labelled. |
| Dissection Lab | `/dissection` | Implemented | 5 guides; deep links `guide`, `layer`. Only modelled structures. |
| Pathology Lab | `/diseases` | Implemented | 16 conditions; deep links `id`, `panel`, `compare`. Normal anatomy only (no disease models). |
| HUMANX Intelligence | `/intelligence`, tutor panel | Implemented, **demo without key** | No `ANTHROPIC_API_KEY` here: answers come from the labelled demo tutor (`demoTutor.ts`). Actions are validated (`actions.ts`). |
| Medical library | `/library` | Implemented | MedlinePlus / NCBI references. |
| Challenge Arena | `/arena` | Implemented | 6 modes; answers go to the learning record. **No deep link** to practise one structure. Hub text still said "No accounts". |
| Immersive Mode | `/immersive` | Implemented; AR **device-dependent, untested** | Deep links `focus`, `from`, `tour`. |
| Gesture control | panel in Explorer / Immersive | Implemented, **untested in automation** (needs a camera) | Consent first; no footage stored. |
| Student learning system | `/learning` | Implemented locally; **account sync untested** | Paths, recommendations, revision, resume tour. No saved-research section. |
| Classroom | `/classroom` | Implemented; **untested with Supabase** | Needs accounts. Separate clients never tested together. |
| Faculty Studio / courses | `/studio`, `/courses` | Implemented; **untested with Supabase** | Needs accounts. Preview mode tested. |
| Research Lab | `/research` | Implemented | Live sources tested; AI parts need a key; sync needs accounts. |

## 2. Mock, placeholder or degraded behaviour (all labelled in the interface)
- Demo tutor answers when no AI key is configured.
- Placeholder geometry when the anatomical model fails to load (warning shown).
- Accounts, classroom, courses and library sync are unavailable until Supabase is configured; pages say so.

## 3. Broken
- None found in the worlds above at the start of Phase 12 (console checked on hub, Explorer, Living, Dissection, Pathology, Arena, Research, Studio).
- Production build blocked by a OneDrive placeholder in `.next/static` (environment, not code).

## 4. Incomplete backend integration
- Learning events accept no `research` or `classroom` world (database check constraint), so nothing done in the Research Lab is recorded.
- The tutor's context knows no world for `/research`, `/courses`, `/classroom`, `/learning`.

## 5. Duplicates
- Two PubMed clients: `src/lib/medical/pubmed.ts` (organ panel reviews) and `src/lib/research/pubmed.ts` (Research Lab). Kept: different queries and shapes; the organ panel now links into the Research Lab.
- Two tour systems: the scroll journey (`/tour`) and guided tours (`tour-guide`). Different purposes; kept.
- Two `labStore`s (Dissection, Pathology): separate state for separate worlds; not a duplicate.
- Several world maps from route to world: `data/worlds.ts` (hub), `progress/worlds.ts` (events), `ai-tutor/useTutorContext.ts` (tutor), TopNav's `WORLD_OF`. Phase 12 adds the missing routes to all of them.

## 6. Navigation inconsistencies
- From a structure, only the Pathology Lab and research were reachable; Living Human, Dissection, Arena, Immersive and the tutor had no link from the selected structure.
- "Back" after a cross-world link existed only Explorer → Research.
- Hub did not offer Research Lab, Classroom or Courses; the top bar did.
- No visible way back to student home except the learner chip.

---

# Phase 12 results (2026-12-22)

## What changed
- **One map of worlds.** `src/data/worlds.ts` now lists all 10 worlds with their routes and an honest status ("Needs accounts" for Classroom and Courses when Supabase is not configured). `worldOfRoute()` serves the hub, the top-bar breadcrumb and the tutor; TopNav's `WORLD_OF` and the tutor's private map are gone.
- **Shared anatomical reference.** `src/lib/anatomy/crossWorld.ts` derives, from stable organ ids only, where a structure can be studied: Living simulations, Dissection guides, Pathology conditions (primary first), Arena questions, Immersive Mode and the Research Lab. The organ inspector shows it as "Study it across HUMANX". Nothing is listed unless real content exists for that structure.
- **Arena structure practice.** `/arena?topic=organ:<id>` starts a 10-question practice round on that structure (unranked, like revision). If you're already practising that structure, it resumes; otherwise it asks before replacing an unfinished run.
- **Context-preserving return.** Cross-world links carry `?back=`; the top bar shows "← Back to <world>". `src/lib/navigation.ts` accepts only HUMANX paths (no external or protocol-relative URLs).
- **Tutor context everywhere.** Non-3D pages (Research Lab paper and search) set a page topic, so the tutor knows what you are reading. Dwell-based "explored" events are recorded only in 3D worlds, so stale selections no longer get recorded from other pages.
- **My learning → Pick up again.** Recently explored structures (from the learning record, one per structure) and saved research papers, each one click away.

## Sections 3–4 now
- Broken: none found. The production build passes (`npm run build`); the OneDrive lock has cleared.
- Tutor context covers every route. Research Lab actions are recorded as learning events since migration `20261224000000_research_activity.sql` (see README, My learning).

## End-to-end journeys (run in the browser on the dev server)
| Journey | Result |
|---|---|
| A. Explorer heart → physiology → pathology → tutor → check → progress | **Works.** Heart → Heartbeat simulation (back chip returns to the heart) → Coronary artery disease → tutor answered in context (demo mode, labelled) and recorded `tutor_question` → Arena practice: Heart → answer recorded `answered organ:heart correct=false`. |
| B. Student home → resume → recommendation → revision | **Works (local record).** My learning showed the heart under Pick up again, a recommendation with its reason, the heart queued for revision after the wrong answer, and `?revise=organ:heart` opened a 6-question revision quiz. Account sync not tested (no Supabase here). |
| C. Studio lesson → publish | **Not run.** Needs Supabase accounts and a faculty user; covered only by the existing PGlite SQL/RLS tests. |
| D. Research search → save → anatomy | **Works** (Phase 11 browser test); in Phase 12 the paper page sets the tutor topic ("Viewing Heart") and the saved paper appears in My learning. |
| E. Classroom → shared anatomy → live check → sync | **Not run.** Needs Supabase and two separate clients; not claimed. |

## Not verified / known gaps
- Hub carousel entry into the new worlds was not clicked through (the card was off-screen in the carousel); the hub rows and statuses were checked.
- Moving between worlds remounts each world's canvas; the GLB comes from the HTTP cache (300-byte revalidation, not a 5.5 MB re-download), but the model is re-parsed per world.
- Research Lab activity: recorded locally and validated by the server; the migration has not been applied to any hosted database from here.
