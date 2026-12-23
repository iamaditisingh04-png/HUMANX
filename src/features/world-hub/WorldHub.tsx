"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ArrowRight, Clapperboard, Compass } from "lucide-react";
import { useAnatomyStore } from "@/lib/store";
import { getOrgan, ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { WORLDS, type World } from "@/data/worlds";
import { MaskReveal } from "@/components/ui/motion/MaskReveal";
import { ModelStatusOverlay } from "@/features/body-explorer/ModelStatusOverlay";
import { ease } from "@/lib/motion";
import { Button } from "@/components/ui/Button";
import { consumeIntro, hotspotElements, SYSTEM_HOTSPOTS, useHubStore, type HubExit } from "./hubStore";
import type { SystemId } from "@/types/anatomy";
import { centerOf, WorldIndex } from "./WorldIndex";
import { IntroOverlay } from "./intro/IntroOverlay";
import { claimIntro, useIntroStore } from "./intro/introStore";
import { prefersReducedMotion } from "@/lib/motion";
import { WorldCarousel } from "./WorldCarousel";
import { useTouch } from "@/lib/useMedia";

const HubScene = dynamic(() => import("./HubScene"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <div className="flex w-56 flex-col items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.24em] text-slate-500">
        Preparing the specimen
        <div className="hx-skeleton h-px w-full" />
      </div>
    </div>
  ),
});

const EXPLORER = WORLDS[0];

/** Applies a world's or a system's preview to the central model while it is hovered. */
function usePreview() {
  useEffect(() => {
    const apply = () => {
      const { hoveredWorld, hoveredSystem, exit } = useHubStore.getState();
      if (exit) return;
      const a = useAnatomyStore.getState();
      const loaded = new Set(a.loadedIds);
      const world = WORLDS.find((w) => w.id === hoveredWorld);
      const system = hoveredSystem ?? world?.preview.system;
      let ids = world?.preview.highlight ?? [];
      if (system) ids = a.loadedIds.filter((id) => ORGANS[id]?.system === system);
      a.setHighlight(ids.filter((id) => loaded.has(id)));
      a.setLayerMode(world?.preview.layer ?? "translucent");
    };
    return useHubStore.subscribe((s, p) => {
      if (s.hoveredWorld !== p.hoveredWorld || s.hoveredSystem !== p.hoveredSystem) apply();
    });
  }, []);
}

/** Which side of the marker its label sits on (keeps labels off the body's midline). */
const LABEL_SIDE: Record<string, "left" | "right"> = {
  nervous: "right",
  endocrine: "left",
  respiratory: "left",
  cardiovascular: "right",
  digestive: "left",
  urinary: "right",
  skeletal: "right",
};

/**
 * Animated system indicators over the model. Plain DOM buttons; the 3D scene positions them
 * every frame. Hover/focus previews the system on the model; click opens its structure.
 */
function HotspotLayer({ visible, onOpen }: { visible: boolean; onOpen: (organId: string, origin: [number, number]) => void }) {
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const hoveredSystem = useHubStore((s) => s.hoveredSystem);
  const set = useHubStore.getState().setHoveredSystem;
  const spots = SYSTEM_HOTSPOTS.filter((h) => loadedIds.includes(h.organ));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-label="Anatomical systems on the model" role="group">
      {spots.map((h, i) => {
        const sys = SYSTEM_BY_ID[h.system];
        const active = hoveredSystem === h.system;
        const left = LABEL_SIDE[h.system] === "left";
        return (
          <div
            key={h.system}
            ref={(el) => {
              hotspotElements[h.system as SystemId] = el;
            }}
            className="absolute left-0 top-0 will-change-transform"
            style={{ visibility: "hidden" }}
          >
            <button
              type="button"
              aria-label={`${sys.name} system — open ${ORGANS[h.organ]?.name ?? "it"} in Body Explorer`}
              onPointerEnter={() => set(h.system)}
              onPointerLeave={() => set(null)}
              onFocus={() => set(h.system)}
              onBlur={() => set(null)}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                onOpen(h.organ, [r.left + r.width / 2, r.top + r.height / 2]);
              }}
              tabIndex={visible ? 0 : -1}
              className="hx-hotspot group pointer-events-auto relative -ml-3.5 -mt-3.5 grid h-7 w-7 place-items-center rounded-full"
              style={{
                opacity: visible ? 1 : 0,
                transform: `scale(${visible ? 1 : 0.4})`,
                transition: `opacity .6s ${0.15 + i * 0.09}s, transform .6s cubic-bezier(.16,1,.3,1) ${0.15 + i * 0.09}s`,
                pointerEvents: visible ? "auto" : "none",
                ["--hx-c" as string]: sys.color,
              }}
            >
              <span className="hx-hotspot-ring absolute inset-1 rounded-full" style={{ animationDelay: `${i * 0.4}s` }} />
              <span
                className={`h-[7px] w-[7px] rounded-full transition-transform duration-300 ${active ? "scale-150" : "group-hover:scale-150"}`}
                style={{ background: sys.color, boxShadow: `0 0 10px ${sys.color}` }}
              />
              <span
                className={`pointer-events-none absolute top-1/2 hidden -translate-y-1/2 whitespace-nowrap font-mono text-[10.5px] uppercase tracking-[0.18em] transition-all duration-300 md:block ${
                  left ? "right-8" : "left-8"
                } ${active ? "text-slate-50" : "text-slate-400/80 group-hover:text-slate-100"}`}
              >
                {sys.name}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** What the model is showing right now, in words (also announced to screen readers). */
function PreviewCaption() {
  const hoveredId = useAnatomyStore((s) => s.hoveredId);
  const hoveredWorld = useHubStore((s) => s.hoveredWorld);
  const hoveredSystem = useHubStore((s) => s.hoveredSystem);
  const organ = getOrgan(hoveredId);
  const world = WORLDS.find((w) => w.id === hoveredWorld);
  const touch = useTouch();
  const act = touch ? "tap" : "click";

  let key = touch ? "idle-touch" : "idle";
  let line: React.ReactNode = touch ? <>Tap any structure to explore it</> : <>Move across the figure · click any structure to explore it</>;
  if (organ) {
    key = `o-${organ.id}`;
    line = (
      <>
        <span className="text-slate-100">{organ.name}</span> · {SYSTEM_BY_ID[organ.system].name} — {act} to open
      </>
    );
  } else if (hoveredSystem) {
    key = `s-${hoveredSystem}`;
    line = (
      <>
        <span className="text-slate-100">{SYSTEM_BY_ID[hoveredSystem].name} system</span> highlighted
      </>
    );
  } else if (world) {
    key = `w-${world.id}`;
    line = (
      <>
        Previewing <span style={{ color: world.accent }}>{world.title}</span>
      </>
    );
  }

  return (
    <div aria-live="polite" className="pointer-events-none h-5 overflow-hidden px-3 text-center font-mono text-[10.5px] uppercase tracking-[0.12em] text-slate-500 sm:tracking-[0.18em] [&_p]:truncate">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={key}
          initial={{ y: 12, opacity: 0, filter: "blur(4px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: -12, opacity: 0, filter: "blur(4px)" }}
          transition={{ duration: 0.25, ease: ease.out }}
        >
          {line}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

/** Cinematic exit: the world's colour opens as a circle from the chosen control, its title rises, then we navigate. */
function ExitVeil({ exit }: { exit: HubExit }) {
  const [x, y] = exit.origin;
  return (
    <motion.div
      className="fixed inset-0 z-[70] grid place-items-center bg-midnight-950"
      initial={{ clipPath: `circle(0px at ${x}px ${y}px)` }}
      animate={{ clipPath: `circle(150vmax at ${x}px ${y}px)` }}
      transition={{ duration: 0.85, ease: ease.inOut }}
      role="status"
      aria-live="assertive"
    >
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: `radial-gradient(60% 50% at 50% 55%, ${exit.accent}26, transparent 70%)` }}
      />
      <div className="relative text-center">
        <motion.p
          className="font-mono text-[11px] uppercase tracking-[0.3em] text-slate-400"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.4 }}
        >
          World {exit.index} · Entering
        </motion.p>
        <MaskReveal
          text={exit.title}
          delay={0.3}
          className="mt-3 block font-display text-[clamp(40px,7vw,96px)] font-light leading-none tracking-[-0.03em] text-medical"
        />
        <motion.div
          className="mx-auto mt-6 h-px w-48 origin-center"
          style={{ background: `linear-gradient(90deg, transparent, ${exit.accent}, transparent)` }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.4, duration: 0.8, ease: ease.out }}
        />
      </div>
    </motion.div>
  );
}

export function WorldHub() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [intro] = useState(() => (typeof window === "undefined" ? "full" : consumeIntro()));
  const [revealWorlds, setRevealWorlds] = useState(false);
  const [showHotspots, setShowHotspots] = useState(false);
  const exit = useHubStore((s) => s.exit);
  const modelStatus = useAnatomyStore((s) => s.model.status);
  const placeholder = useAnatomyStore((s) => s.model.active.isPlaceholder);
  const attribution = useAnatomyStore((s) => s.model.active.attribution);
  // The interface arrives once the opening sequence (first visit of a session) has finished.
  const ui = useIntroStore((s) => s.phase === "off");
  usePreview();

  // Decided before the first paint, so a returning visitor never sees the cover.
  useLayoutEffect(() => {
    const intro = useIntroStore.getState();
    if (claimIntro()) intro.play(prefersReducedMotion() ? "still" : "full");
    else intro.finish();
    // Left mid-sequence: the next visit decides again (and still owes the intro).
    return () => useIntroStore.setState({ phase: "pending" });
  }, []);

  const enter = useCallback(
    (target: { href: string; title: string; index: string; accent: string }, origin: [number, number]) => {
      if (useHubStore.getState().exit) return;
      router.prefetch(target.href);
      useHubStore.getState().setHoveredWorld(null);
      useHubStore.getState().setHoveredSystem(null);
      useAnatomyStore.getState().setHighlight([]);
      useHubStore.getState().setExit({ ...target, origin });
      window.setTimeout(() => router.push(target.href), reduced ? 120 : 950);
    },
    [router, reduced],
  );

  const enterWorld = useCallback((w: World, href: string, origin: [number, number]) => enter({ href, title: w.title, index: w.index, accent: w.accent }, origin), [enter]);

  const openStructure = useCallback(
    (organId: string, origin: [number, number]) =>
      enter({ href: `/explorer?focus=${encodeURIComponent(organId)}`, title: ORGANS[organId]?.name ?? EXPLORER.title, index: EXPLORER.index, accent: EXPLORER.accent }, origin),
    [enter],
  );

  // Reset the shared anatomy state for the hub, then: clicking a structure opens it in the explorer.
  useEffect(() => {
    const a = useAnatomyStore.getState();
    a.select(null);
    a.hover(null);
    a.isolate(null);
    a.resetVisibility();
    a.setHighlight([]);
    a.setLayerMode("translucent");
    const unsub = useAnatomyStore.subscribe((s, p) => {
      if (s.selectedId && s.selectedId !== p.selectedId && ORGANS[s.selectedId]) {
        const id = s.selectedId;
        useAnatomyStore.getState().select(null);
        openStructure(id, [window.innerWidth / 2, window.innerHeight / 2]);
      }
    });
    return () => {
      unsub();
      const h = useHubStore.getState();
      h.setExit(null);
      h.setHoveredWorld(null);
      h.setHoveredSystem(null);
      useAnatomyStore.getState().setHighlight([]);
    };
  }, [openStructure]);

  // Prefetch a world's page while it is being considered, so entering feels immediate.
  useEffect(
    () =>
      useHubStore.subscribe((s, p) => {
        const w = WORLDS.find((x) => x.id === s.hoveredWorld);
        if (w?.entry && s.hoveredWorld !== p.hoveredWorld) router.prefetch(w.entry.href);
      }),
    [router],
  );

  // Choreography: worlds slide in during the camera dolly; system markers appear once it settles.
  useEffect(() => {
    if (!ui) return setRevealWorlds(false);
    const t = window.setTimeout(() => setRevealWorlds(true), reduced ? 0 : intro === "full" ? 900 : 200);
    return () => window.clearTimeout(t);
  }, [intro, reduced, ui]);
  useEffect(() => {
    if (!ui) return setShowHotspots(false);
    if (modelStatus === "loading") return;
    const t = window.setTimeout(() => setShowHotspots(true), reduced ? 0 : intro === "full" ? 2600 : 700);
    return () => window.clearTimeout(t);
  }, [modelStatus, intro, reduced, ui]);

  const d = useMemo(() => (intro === "full" ? 1 : 0.35), [intro]);

  return (
    <div className="relative h-screen overflow-y-auto overflow-x-hidden bg-midnight-950 lg:overflow-hidden">
      <IntroOverlay />
      {ui && (
      <>
      {/* Header: identity on the left, honest status on the right. */}
      <header className="absolute inset-x-0 top-0 z-30 flex h-14 items-center justify-between px-5 sm:px-8">
        <div className="flex items-baseline gap-3">
          <MaskReveal text="HUMANX" delay={0.1 * d} className="font-display text-[15px] font-semibold tracking-[0.34em] text-slate-50" />
          <motion.span
            className="hidden font-mono text-[10.5px] uppercase tracking-[0.22em] text-slate-500 sm:inline"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 * d }}
          >
            World Hub
          </motion.span>
        </div>
        <motion.div
          className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 * d }}
        >
          <span className="hidden rounded-full border border-white/10 px-2.5 py-1 md:inline">Educational · not a diagnostic tool</span>
          <span className="flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1">
            <span className={`h-1.5 w-1.5 rounded-full ${modelStatus === "loading" ? "animate-pulse bg-slate-400" : placeholder ? "bg-amber-400" : "bg-emerald-400/80"}`} />
            {modelStatus === "loading" ? "Loading model" : placeholder ? "Placeholder model" : "Anatomy model ready"}
          </span>
          <button
            type="button"
            title="Replay the introduction"
            onClick={() => {
              useHubStore.getState().setHoveredWorld(null);
              useHubStore.getState().setHoveredSystem(null);
              useIntroStore.getState().play(prefersReducedMotion() ? "still" : "full");
            }}
            className="flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 transition-colors hover:border-cyan-300/40 hover:text-slate-200"
          >
            <Clapperboard size={11} strokeWidth={1.75} />
            <span className="hidden sm:inline">Replay intro</span>
          </button>
        </motion.div>
      </header>
      </>
      )}

      {/* The specimen: full-bleed behind the interface on desktop, a hero band on mobile. */}
      <section
        aria-label="Interactive 3D anatomy model"
        // On small screens the opening fills the screen, then settles into the hero band.
        className={`relative min-h-[420px] transition-[height] duration-1000 ease-out lg:absolute lg:inset-0 lg:h-auto ${ui ? "h-[62vh]" : "h-[100svh]"}`}
      >
        <HubScene intro={intro} />
        {ui && (
          <>
            <HotspotLayer visible={showHotspots} onOpen={openStructure} />
            <ModelStatusOverlay />
            <div className="pointer-events-none absolute inset-x-0 bottom-4 lg:bottom-8">
              <PreviewCaption />
            </div>
          </>
        )}
      </section>

      {ui && (
      <>

      {/* Interface layer */}
      <div className="relative z-10 flex flex-col gap-10 px-5 pb-10 pt-6 sm:px-8 lg:pointer-events-none lg:absolute lg:inset-0 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:px-10 lg:pb-16 lg:pt-14 xl:px-14">
        <div className="max-w-[440px] lg:pointer-events-auto lg:w-[34%] xl:w-[400px]">
          <motion.p
            className="font-mono text-[10.5px] uppercase tracking-[0.3em] text-cyan-200/70"
            initial={{ clipPath: "inset(0 100% 0 0)" }}
            animate={{ clipPath: "inset(0 0% 0 0)" }}
            transition={{ duration: 0.8, ease: ease.out, delay: 0.3 * d }}
          >
            An anatomy learning universe
          </motion.p>
          <h1 className="mt-4 font-display text-[clamp(40px,4.6vw,68px)] font-light leading-[0.98] tracking-[-0.035em] text-medical">
            <MaskReveal text="The human body," delay={0.4 * d} step={0.08} className="block" />
            <MaskReveal text="as a world to explore." delay={0.6 * d} step={0.08} className="block text-slate-400" />
          </h1>
          <motion.p
            className="mt-5 max-w-[360px] text-[14.5px] leading-relaxed text-slate-300"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: ease.out, delay: 0.9 * d }}
          >
            Connected worlds for students, educators and medical learners, built around real anatomical models, female and male. Start with the body itself.
          </motion.p>
          <motion.div
            className="mt-7 flex flex-wrap items-center gap-2.5"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: ease.out, delay: 1.05 * d }}
          >
            <Button
              variant="primary"
              size="lg"
              magnetic
              iconEnd={ArrowRight}
              onClick={(e) => enterWorld(EXPLORER, EXPLORER.entry!.href, centerOf(e.currentTarget))}
            >
              Enter Body Explorer
            </Button>
            <Button size="lg" icon={Compass} onClick={(e) => enterWorld(EXPLORER, "/tour", centerOf(e.currentTarget))}>
              Guided journey
            </Button>
          </motion.div>

          {placeholder && (
            <p className="mt-6 flex max-w-[360px] items-start gap-2 rounded-card border border-amber-300/20 bg-warning-surface/80 px-3 py-2 text-[11px] leading-snug text-amber-100/80">
              <AlertTriangle size={14} className="mt-px shrink-0" />
              <span>
                <b className="font-semibold">Placeholder geometry.</b> The anatomical model could not be loaded, so simplified shapes are shown. They are
                not medically accurate.
              </span>
            </p>
          )}
        </div>

        <div className="lg:hidden">
          <WorldCarousel onEnter={enterWorld} />
        </div>
        <div className="hidden w-full lg:block lg:pointer-events-auto lg:max-h-[calc(100vh-9rem)] lg:w-[360px] lg:overflow-y-auto lg:pr-1 xl:w-[400px] thin-scroll">
          <WorldIndex onEnter={enterWorld} reveal={revealWorlds} />
        </div>
      </div>

      {attribution && (
        <p className="relative z-10 px-5 pb-6 font-mono text-[10px] leading-relaxed text-slate-600 sm:px-8 lg:absolute lg:bottom-3 lg:left-10 lg:max-w-[440px] lg:p-0">
          Model: {attribution}.{" "}
          <Link className="underline hover:text-slate-400" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
            License
          </Link>
        </p>
      )}

      </>
      )}

      <AnimatePresence>{exit && <ExitVeil key="veil" exit={exit} />}</AnimatePresence>
    </div>
  );
}
