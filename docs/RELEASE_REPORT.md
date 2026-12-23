# HUMANX v1.0 release report

> **Outdated in part (23 December 2026).** HUMANX is now live at https://humanx-as.vercel.app from commit `860ba3a`. The two-body work is
> newer and not deployed. Its status is in [`ANATOMY_INTEGRATION_REPORT.md`](ANATOMY_INTEGRATION_REPORT.md). The live checklist has not been run.

| | |
|---|---|
| **Release version** | 1.0.0-rc.1 (becomes 1.0.0 once the live checks below pass) |
| **Report date** | 22 December 2026 |
| **Production URL** | **None yet.** No hosting platform is connected to this repository. |
| **Deployment platform** | Not selected. Vercel is recommended and documented ([`DEPLOYMENT.md`](DEPLOYMENT.md)). |
| **Deployment date** | Not deployed |
| **Source** | The last pushed commit is `2905df0`. The release (Phases 5–14 and this one) is not yet committed or pushed. |

## Verdict: Not ready — blockers remain

The product is ready; the release isn't, because nothing has been deployed. Every check that can run without a
host passed. But HUMANX has no live URL, so HTTPS, live asset loading, live integrations and the deployed
security headers can't have been verified. This release's own rule is not to announce a release until the live
application has been checked.

**Path to a release:**
1. Commit and push.
2. Deploy to Vercel in **guest mode** (no Supabase variables).
3. Run the checklist in `DEPLOYMENT.md` §5.

If it passes, the status becomes **Ready for controlled beta**. Guest mode would still have no unresolved code
blockers, but "public release" also needs its accounts features (classroom, courses, studio, sync) verified on a
real Supabase project. Until then they stay switched off, which the app handles cleanly.

## Verified (on a local production build, 22 December 2026)

| Check | Result |
|---|---|
| Production build (`next build`) | Passes |
| TypeScript (`tsc --noEmit`) | Clean |
| Automated tests | 165 of 165 pass: unit, route, research-failure and RLS tests, with all six migrations on PGlite |
| Dependency audit | 0 vulnerabilities |
| Security headers, request id | Present: HSTS, X-Frame-Options, CSP, COOP, Permissions-Policy, Referrer-Policy, nosniff |
| Cross-site POST to the AI routes | Refused (403 when the backend is configured, per tests) |
| Account APIs with accounts off | All 8 refuse with a clear message (503); nothing is exposed |
| Auth callback | `next` is sanitised, and redirects stay on the same origin |
| Bad input to the medical, research and tutor routes | Rejected with plain messages (400) |
| No AI key | The tutor says "No AI backend is configured" and the UI uses its labelled demo mode |
| Upstream failure handling | Tested: either research source can fail and the page names it; MedlinePlus failure shows a retry |
| Walkthrough | All 15 steps below |

**Walkthrough on the production build:**

| # | Step | Result |
|---|---|---|
| 1–3 | Open HUMANX, intro, World Hub | Intro plays; *Skip intro* returns to the hub |
| 4 | Body Explorer | Heart selected, isolated and labelled |
| 5 | Living Human | Heartbeat simulation runs, with speed controls |
| 6 | Dissection Lab | Tools and guided sequences present |
| 7 | Pathology Lab | Conditions list, filters and 3D markers |
| 8 | HUMANX Intelligence | Sourced demo answer with citations; honest "no content" reply |
| 9 | Challenge Arena | Daily question answered, scored and explained |
| 10 | Immersive Mode | Loads and takes keyboard and mouse control |
| 11 | Student progress | History, XP, streak, revision and achievements updated |
| 12 | Research Lab | Loads; live searches were tested earlier in development |
| 13 | Faculty workflows | Gate screen only (no Supabase) |
| 14 | Persistence | Progress survived a server restart and reloads (browser storage) |
| 15 | Unauthorised access | Blocked: APIs refuse, and RLS tests cover cross-user reads and writes |

## Pending (not verified; needs configuration or a live deployment)

| Item | Needs |
|---|---|
| Production URL, HTTPS, DNS | A Vercel project (or another host) and an optional domain |
| Live 3D asset delivery and caching | A deployment |
| Live research and library searches from the host | A deployment with outbound internet |
| Live AI tutor, quizzes, summaries, research assistant | `ANTHROPIC_API_KEY` on the host, and a spending limit |
| Accounts: sign-in, sync, export, deletion | A Supabase project, all six migrations, redirect URLs, SMTP |
| Faculty studio, courses, enrolment | The same, plus a first administrator |
| Classroom with several people | The same, plus two people in separate browsers |
| Hand gestures over HTTPS | A deployment and a camera |
| AR | A WebXR-capable device |

## Database migration status

- Six migrations; none has been applied anywhere, since no Supabase project exists.
- Reviewed for this release (details in `DEPLOYMENT.md` §3):
  - the ordering is correct;
  - nothing is destructive;
  - constraint changes only widen;
  - every table has RLS;
  - indexes on the main lookup columns.
- They are safe for a project that already has data from earlier migrations.
- Applying them is the project owner's step, after a backup.

## Security verification status

- **Code level:** verified. See `security-report.md` and the checks above.
- **Deployed environment:** **not verified.** `DEPLOYMENT.md` §5 lists the checks to run against the live URL.

## Known limitations

- The anatomy is simplified for education (45 structures). HUMANX is not a clinical tool.
- No pathological 3D models exist.
- Rate limits are kept per instance, in memory.
- Account features have only been tested against PGlite.
- AR has not been tested on a device.
- A "Maximum update depth exceeded" error appeared once in the Research Lab reader and couldn't be reproduced.

## Demo

[`DEMO.md`](DEMO.md) has the script, a preparation checklist and a fallback plan. It uses only guest-mode
features verified above.

## Rollback

See [`DEPLOYMENT.md`](DEPLOYMENT.md) §7.
- **App:** promote the previous Vercel deployment.
- **Configuration:** remove the Supabase variables to return to guest mode.
- **Database:** the migrations only add things. Restore from the pre-migration backup only if rolling back past
  Phase 13 with accounts on. Never reset production.
