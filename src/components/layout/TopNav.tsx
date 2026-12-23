"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ChevronDown, LayoutGrid, Orbit, Sparkles, Tag } from "lucide-react";
import { returnLabel, safeReturn } from "@/lib/navigation";
import { PulseRing, usePulseKey } from "@/components/ui/motion/Pulse";
import { spring } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";
import { BodyChip } from "@/components/anatomy/BodySwitch";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { TutorDock } from "@/features/ai-tutor/TutorDock";
import { useActivity } from "@/features/learning/useActivity";
import { immersiveHref } from "@/features/immersive/routes";
import { useGuideStore } from "@/features/tour-guide/guideStore";
import { GlobalSearch } from "./GlobalSearch";
import { LearnerChip } from "@/features/progress/ui/LearnerChip";

const NAV: { label: string; href: string }[] = [
  { label: "Explorer", href: "/explorer" },
  { label: "Journey", href: "/tour" },
  { label: "Living", href: "/living" },
  { label: "Dissection", href: "/dissection" },
  { label: "Pathology", href: "/diseases" },
  { label: "Arena", href: "/arena" },
  { label: "Intelligence", href: "/intelligence" },
  { label: "Library", href: "/library" },
  { label: "Research", href: "/research" },
  { label: "Courses", href: "/courses" },
  { label: "Classroom", href: "/classroom" },
];

/** Pages outside the main strip, named in the phone menu button. */
const OTHER_PLACES: Record<string, string> = { "/learning": "My learning", "/studio": "Studio", "/tour": "Journey" };

const isActive = (href: string, pathname: string) => href === pathname || pathname.startsWith(`${href}/`);

/** Phones: one button naming where you are, opening the list of worlds (the strip doesn't fit). */
function NavMenu({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const current = NAV.find((n) => isActive(n.href, pathname))?.label ?? OTHER_PLACES[pathname.split("/").slice(0, 2).join("/")];
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className="relative md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="hx-nav-menu"
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 items-center gap-1 rounded-control border border-line px-2 text-[12.5px] text-slate-200"
      >
        {current ?? "Worlds"}
        <ChevronDown size={13} aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <nav id="hx-nav-menu" aria-label="Primary" className="panel absolute left-0 top-10 z-40 grid w-56 gap-0.5 rounded-card border border-line-strong p-1.5 shadow-2xl">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={isActive(n.href, pathname) ? "page" : undefined}
                className={`flex min-h-10 items-center rounded-control px-3 text-[13.5px] ${isActive(n.href, pathname) ? "bg-accent-soft text-slate-50" : "text-slate-300 hover:bg-white/[0.05]"}`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}

/**
 * Tablets and up: the worlds that fit, in order, then "More" for the rest. Measured, not guessed, so
 * nothing silently scrolls out of sight on a laptop. The current world always stays visible.
 */
function PriorityNav({ pathname }: { pathname: string }) {
  const navRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(NAV.length);
  const [more, setMore] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const measure = measureRef.current;
    if (!nav || !measure) return;
    const compute = () => {
      const widths = [...measure.children].map((c) => (c as HTMLElement).offsetWidth);
      const total = widths.reduce((a, b) => a + b, 0);
      const room = nav.clientWidth;
      if (total <= room) return setFit(NAV.length);
      let used = 76; // the "More" button
      let n = 0;
      while (n < widths.length && used + widths[n] <= room) used += widths[n++];
      setFit(Math.max(1, n));
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(nav);
    void document.fonts?.ready.then(compute);
    return () => ro.disconnect();
  }, []);

  useEffect(() => setMore(false), [pathname]);
  useEffect(() => {
    if (!more) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMore(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [more]);

  // Keep the active world in view: it takes the last visible place if it would be hidden.
  const activeIndex = NAV.findIndex((n) => isActive(n.href, pathname));
  let shown = NAV.slice(0, fit);
  if (activeIndex >= fit && fit > 0) shown = [...NAV.slice(0, fit - 1), NAV[activeIndex]];
  const rest = NAV.filter((n) => !shown.includes(n));
  const cls = "relative flex shrink-0 items-center px-2.5 text-[12.5px] transition-colors sm:px-3";

  return (
    <div ref={navRef} className="relative hidden h-11 min-w-0 flex-1 md:block">
      {/* Invisible copy used only to measure each link's width. */}
      <div ref={measureRef} aria-hidden className="pointer-events-none invisible absolute flex h-0 overflow-hidden">
        {NAV.map((n) => (
          <span key={n.href} className={cls}>
            {n.label}
          </span>
        ))}
      </div>
      <nav className="flex h-11 items-stretch" aria-label="Primary" onPointerLeave={() => setHovered(null)}>
        {shown.map((n) => {
          const active = isActive(n.href, pathname);
          return (
            <Link
              key={n.label}
              href={n.href}
              aria-current={active ? "page" : undefined}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(n.href)}
              className={`${cls} ${
                active
                  ? "text-slate-100 after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:rounded-full after:bg-accent-strong"
                  : "text-slate-400 hover:text-slate-100"
              }`}
            >
              {/* Tap pill glide: one pill follows the pointer along the bar. */}
              {hovered === n.href && <motion.span layoutId="hx-nav-pill" transition={spring.soft} className="absolute inset-x-0 inset-y-2 rounded-control bg-white/[0.06]" />}
              <span className="relative">{n.label}</span>
            </Link>
          );
        })}
        {rest.length > 0 && (
          <div className="relative flex items-center">
            <button
              type="button"
              aria-expanded={more}
              aria-controls="hx-nav-more"
              onClick={() => setMore((m) => !m)}
              className="flex h-8 items-center gap-1 rounded-control px-2.5 text-[12.5px] text-slate-400 hover:text-slate-100"
            >
              More
              <ChevronDown size={13} aria-hidden className={`transition-transform ${more ? "rotate-180" : ""}`} />
            </button>
            {more && (
              <>
                <button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-30 cursor-default" onClick={() => setMore(false)} />
                <div id="hx-nav-more" className="panel absolute left-0 top-10 z-40 grid w-52 gap-0.5 rounded-card border border-line-strong p-1.5 shadow-2xl">
                  {rest.map((n) => (
                    <Link key={n.href} href={n.href} className="flex min-h-9 items-center rounded-control px-3 text-[13px] text-slate-300 hover:bg-white/[0.05] hover:text-slate-50">
                      {n.label}
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </nav>
    </div>
  );
}

/** "Back to Body Explorer": shown when a cross-world link brought the student here (`?back=`). */
function ReturnChip({ pathname }: { pathname: string }) {
  const [back, setBack] = useState<string | null>(null);
  useEffect(() => {
    const b = safeReturn(new URLSearchParams(window.location.search).get("back"));
    setBack(b && b.split("?")[0] !== pathname ? b : null);
  }, [pathname]);
  if (!back) return null;
  return (
    <Link
      href={back}
      className="flex shrink-0 items-center gap-1.5 rounded-control border border-accent/35 bg-accent-soft/30 px-2 py-1 text-[12px] text-cyan-50 transition-colors hover:bg-accent-soft"
      title={`Back to ${returnLabel(back)}`}
    >
      <ArrowLeft size={12} aria-hidden />
      <span className="hidden whitespace-nowrap sm:inline">Back to {returnLabel(back)}</span>
      <span className="sr-only sm:hidden">Back to {returnLabel(back)}</span>
    </Link>
  );
}

function ToggleChip({ active, onClick, icon: Icon, label, ai }: { active: boolean; onClick: () => void; icon: typeof Tag; label: string; ai?: boolean }) {
  const pulse = usePulseKey(active);
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      whileTap={{ scale: 0.92 }}
      transition={spring.snap}
      className={`relative flex h-8 items-center gap-1.5 rounded-control border px-2.5 font-mono text-[10.5px] uppercase tracking-[0.12em] transition-colors duration-200 ${
        active ? (ai ? "border-violet/60 bg-violet-soft text-slate-50" : "border-accent-strong/50 bg-accent-soft text-slate-100") : "border-line text-slate-500 hover:border-line-strong hover:text-slate-300"
      }`}
    >
      <Icon size={12} strokeWidth={1.75} />
      {label}
      <PulseRing trigger={pulse} className="rounded-control" />
    </motion.button>
  );
}

/**
 * Into Immersive Mode from wherever the student is. The way back keeps this page's own place
 * (its query, such as an open condition); the selected structure and a running tour come along.
 */
function ImmersiveLink({ pathname }: { pathname: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      title="Immersive Mode"
      onClick={() => {
        const g = useGuideStore.getState();
        // In the arena the selection is an answer being chosen, so it is not carried over.
        const focus = pathname === "/arena" ? null : useAnatomyStore.getState().selectedId;
        let href = immersiveHref({ path: pathname, query: window.location.search, focus });
        if (pathname === "/explorer" && g.active) href += `${href.includes("?") ? "&" : "?"}tour=${g.tourId}&step=${g.step}`;
        router.push(href);
      }}
      className="flex h-8 items-center gap-1.5 rounded-control border border-line px-2.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-slate-400 transition-colors hover:border-accent/50 hover:text-slate-100"
    >
      <Orbit size={12} strokeWidth={1.75} />
      <span className="hidden md:inline">Immersive</span>
    </button>
  );
}

export function TopNav() {
  const pathname = usePathname();
  useActivity();
  const model = useAnatomyStore((s) => s.model);
  const showLabels = useAnatomyStore((s) => s.showLabels);
  const { toggleLabels } = useAnatomyStore.getState();
  const tutorOpen = useTutorStore((s) => s.open);
  const dot = model.status === "loading" ? "bg-slate-400 animate-pulse" : model.active.isPlaceholder ? "bg-amber-400" : "bg-emerald-400/80";

  return (
    <>
    <header className="relative z-20 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line bg-ink-950 px-3 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-6">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            aria-label="Back to the HUMANX World Hub"
            title="World Hub"
            className="group flex items-center gap-2 rounded-control py-1 pr-1 transition-colors"
          >
            <span className="grid h-7 w-7 place-items-center rounded-control border border-line text-slate-400 transition-colors group-hover:border-accent/50 group-hover:text-cyan-100">
              <LayoutGrid size={13} strokeWidth={1.75} />
            </span>
            <span className="font-display text-[14px] font-semibold tracking-[0.16em] text-slate-100 max-[430px]:sr-only sm:tracking-[0.32em]">HUMANX</span>
          </Link>
          <ReturnChip pathname={pathname} />
        </div>
        <NavMenu pathname={pathname} />
        <PriorityNav pathname={pathname} />
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <GlobalSearch />
        <LearnerChip active={pathname === "/learning"} />
        {(pathname === "/explorer" || pathname === "/tour" || pathname === "/living" || pathname === "/dissection" || pathname === "/diseases") && <BodyChip />}
        <ImmersiveLink pathname={pathname} />
        {pathname !== "/intelligence" && <ToggleChip active={tutorOpen} onClick={() => useTutorStore.getState().setOpen(!tutorOpen)} icon={Sparkles} label="Ask" ai />}
        {/* Labels would name the structures the arena asks about. */}
        <span className={pathname === "/arena" ? "hidden" : "hidden sm:contents"}>
          <ToggleChip active={showLabels} onClick={toggleLabels} icon={Tag} label="Labels" />
        </span>
        {(pathname === "/explorer" || pathname === "/tour" || pathname === "/diseases" || pathname === "/living" || pathname === "/dissection" || pathname === "/arena") && <div className="ml-2 hidden xl:flex items-center gap-2 border-l border-line pl-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-slate-500">
          <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
          {model.status === "loading" ? "Loading" : model.active.label}
        </div>}
      </div>
    </header>
    <TutorDock />
    </>
  );
}
