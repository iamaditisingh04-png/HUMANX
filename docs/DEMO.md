# HUMANX live demo (8–10 minutes)

**HUMANX — Explore. Understand. Experience.** One real anatomical model, shared by every world: explore it,
watch it work, take it apart, see what disease changes, ask about it, test yourself, and read the research behind it.

The demo uses only guest-mode features that were verified on a production build. It needs no account, AI key or
camera. Use a laptop with a mouse, a wired or reliable connection, and Chrome or Edge.

## Before the audience arrives (5 minutes)

1. Open the site once in the browser you'll present from, so the 5.5 MB model is cached.
2. In a **private window** (so the intro plays and progress starts empty), open the hub, then close the tab
   without skipping. Keep that private window for the demo.
3. Open a second tab at `/research` and run the topic search you plan to show. This confirms the research
   sources are reachable from the venue's network.
4. Turn on sound only if the room has speakers and you want the intro audio (it is off by default).
5. Zoom the browser to 100%. Use a 1280 px or wider window.

## The journey

| # | Time | Where | Do | Say |
|---|---|---|---|---|
| 1 | 0:00 | `/` | Let the intro play (about 40 s), or press *Skip intro* | "Every world in HUMANX is built around one real anatomical model, Z-Anatomy." |
| 2 | 1:00 | World Hub | Hover the figure; point to the world cards and their status labels | "Each world teaches a different way of seeing the body, and HUMANX labels honestly what's available." |
| 3 | 1:30 | Body Explorer | Click the heart, then *Isolate*, then rotate; open the inspector's cross-world links | Structure → system → where else to study it |
| 4 | 2:30 | Living Human, *Heartbeat* | Set speed to 0.5×; point at the live readouts. Switch to *Breathing* | Physiology as a process, labelled as a simplified teaching simulation |
| 5 | 3:30 | Dissection Lab | Start the guided dissection *The thoracic cavity*: skin → thoracic cage → lungs → heart. Try *Exploded view* | Virtual dissection, layer by layer, with questions at each step |
| 6 | 4:45 | Pathology Lab | Open *Atherosclerosis*; switch between *Healthy* and *Affected*; scroll to the MedlinePlus sections | Disease as a change from normal anatomy, with sources. Schematics are labelled as schematics |
| 7 | 5:45 | *Ask* (top bar) | While on the condition, ask "How does breathing work?" or a question about the condition | Grounded in sourced HUMANX content, with citations, and labelled *Demo, not AI* unless a key is set |
| 8 | 6:45 | Challenge Arena | *Play today's six*; answer two questions; open the explanation | Every answer explains why and cites a source |
| 9 | 7:45 | Research Lab | Pick a body-system topic; open a paper; show the evidence context and the *Open … in 3D* link | Published research beside the anatomy, with no invented scores |
| 10 | 8:45 | My learning | Show history, recommendations ("Why: …"), revision and achievements | Progress computed from what the student actually did, by published rules |

Close on the hub: "Explore. Understand. Experience."

## Things to avoid in a live demo

- **Classroom, courses and the Faculty Studio:** they need a Supabase project and haven't been tested against
  one. Mention them as "built, being validated with accounts".
- **Live AI:** unless a key is set and tested on that deployment, present the tutor as the demo mode it labels
  itself.
- **Hand gestures:** they need a camera, HTTPS, good lighting and a permission prompt. Show them only if you have
  rehearsed in that room.
- **AR:** it has not been tested on a device.

## If something fails

| Problem | What still works | What to do |
|---|---|---|
| Venue network is slow or down | The model, if cached; Explorer, Living Human, Dissection, Arena, the tutor's demo mode, My learning | Skip step 9. In the Pathology Lab, HUMANX's own summaries still show, and the MedlinePlus section says it could not be loaded and offers *Try again*. That is a good moment to point out that it never invents a substitute |
| Research sources (Europe PMC, PubMed) are down | Everything else | Show the Research Lab's message naming the unavailable source, then move on to My learning |
| The deployed site is unreachable | — | Run it locally: `npm run build` then `npm start`, and open `http://localhost:3000`. Rehearse this once before the demo |
| The model fails to load | Labels and panels | Reload once. If the placeholder notice appears, say so: HUMANX tells the student when it isn't showing the real model |
| The browser is slow (weak laptop or GPU) | — | Close other tabs. Turn off *Labels*. Prefer Explorer and Dissection over Immersive Mode |

## Short product description

> **HUMANX — Explore. Understand. Experience.**
> An immersive scientific learning platform that lets students explore human anatomy, understand physiological
> processes, investigate diseases and learn through interactive simulations and AI-powered guidance.
