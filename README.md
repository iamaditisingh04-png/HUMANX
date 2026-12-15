# HUMANX — Explore the Human Body

Interactive 3D anatomy explorer (Next.js · TypeScript · Tailwind · React Three Fiber).

## Run
```
npm install
npm run dev          # http://localhost:3000
npm run build        # production build + type check
npm run typecheck
npm run generate:model   # rebuild the placeholder GLB
npm run setup:mediapipe  # re-copy MediaPipe WASM + hand model into public/mediapipe
```

## Architecture
- `src/lib/store.ts` — Zustand store; the **only** link between the 3D scene and the UI.
- `src/components/anatomy/` — self-contained 3D viewport (canvas, model, camera). Loaded with `next/dynamic` `ssr:false`.
- `src/components/layout/` — top nav, systems sidebar, camera bar.
- `src/features/` — feature modules (body explorer, organ inspector; disease explorer later).
- `src/data/` — organ / system / disease reference data. Organ `id` = mesh name in the GLB.
- `src/lib/modelConfig.ts` — primary model (Z-Anatomy) + placeholder fallback.
- `scripts/z-anatomy/` — Blender export + glTF optimization pipeline for the real model.

## Features
- **Explorer** (`/`) — select, isolate, layers, labels, inspector.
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
- **Anatomy Tutor** (*Tutor* in the top bar, `src/features/ai-tutor/`) — uses the selected structure and current disease
  as context; beginner/advanced; structured answers with *Established* and *Uncertain* parts and sources; declines personal
  diagnosis/treatment questions. **Live mode:** set `ANTHROPIC_API_KEY` in `.env.local` (server-only, never sent to the
  browser); `/api/tutor` then calls Claude (`claude-opus-5-5`, structured JSON output, server-side refusal fallback) with
  the selected structure, disease and its MedlinePlus text as reference material. Links in answers are limited to sources
  the server supplied; requests are rate-limited (12/min per IP). Without a key it runs a **local demo mode** (rule-based,
  built from HUMANX data) and every answer is labelled *Demo · not AI* — including the fallback when a live request fails.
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
