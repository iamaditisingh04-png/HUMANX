"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Search, X } from "lucide-react";
import { DISEASE_PROFILES } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { WORLDS } from "@/data/worlds";
import { ease, spring } from "@/lib/motion";

interface Hit {
  id: string;
  label: string;
  kind: string;
  href: string;
}

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "");

const INDEX: (Hit & { text: string })[] = [
  ...Object.values(ORGANS).map((o) => ({ id: `o-${o.id}`, label: o.name, kind: SYSTEM_BY_ID[o.system].name, href: `/explorer?focus=${o.id}`, text: norm(o.name) })),
  ...DISEASE_PROFILES.map((d) => ({ id: `d-${d.id}`, label: d.name, kind: "Condition", href: `/diseases?id=${d.id}`, text: norm([d.name, ...d.aliases].join(" ")) })),
  ...WORLDS.filter((w) => w.entry).map((w) => ({ id: `w-${w.id}`, label: w.title, kind: "World", href: w.entry!.href, text: norm(w.title) })),
];

/**
 * Search expand: an icon that grows into a field in the header. "/" opens it anywhere,
 * arrows choose, Enter opens, Escape closes and returns focus to the icon.
 */
export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const list = useId();

  const hits = useMemo(() => {
    const t = norm(term.trim());
    if (!t) return [];
    return INDEX.filter((h) => h.text.includes(t))
      .sort((a, b) => Number(b.text.startsWith(t)) - Number(a.text.startsWith(t)))
      .slice(0, 8);
  }, [term]);

  const close = (refocus = true) => {
    setOpen(false);
    setTerm("");
    setAt(0);
    if (refocus) requestAnimationFrame(() => trigger.current?.focus());
  };
  const go = (h: Hit) => {
    close(false);
    // The explorer reads ?focus once on load, so a same-page jump needs a real navigation.
    if (h.href.startsWith("/explorer") && window.location.pathname === "/explorer") window.location.assign(h.href);
    else router.push(h.href);
  };

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.("input, textarea, dialog")) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) {
        setOpen(false);
        setTerm("");
      }
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  return (
    <div ref={root} className="relative" role="search">
      <motion.div
        initial={false}
        animate={{ width: open ? 232 : 32 }}
        transition={spring.soft}
        className={`flex h-8 items-center overflow-hidden rounded-control border transition-colors ${open ? "border-accent/50 bg-ink-900" : "border-line"}`}
      >
        {open ? (
          <>
            <Search size={13} aria-hidden className="ml-2.5 shrink-0 text-slate-400" />
            <input
              ref={input}
              value={term}
              maxLength={60}
              role="combobox"
              aria-label="Search structures, conditions and worlds"
              aria-expanded={hits.length > 0}
              aria-controls={list}
              aria-activedescendant={hits[at] ? `${list}-${at}` : undefined}
              placeholder="Structure, condition, world"
              onChange={(e) => {
                setTerm(e.target.value);
                setAt(0);
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") close();
                else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  if (hits.length) setAt((at + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
                } else if (e.key === "Enter" && hits[at]) go(hits[at]);
              }}
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-[12.5px] text-slate-100 placeholder:text-slate-600 focus:outline-none"
            />
            <button type="button" onClick={() => close()} aria-label="Close search" className="grid h-8 w-8 shrink-0 place-items-center text-slate-500 hover:text-slate-200">
              <X size={13} />
            </button>
          </>
        ) : (
          <button
            ref={trigger}
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Search HUMANX"
            title="Search (press /)"
            className="grid h-8 w-[30px] shrink-0 place-items-center text-slate-400 hover:text-slate-100"
          >
            <Search size={14} />
          </button>
        )}
      </motion.div>
      <AnimatePresence>
        {open && term.trim() && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: ease.out }}
            className="absolute right-0 top-10 z-50 w-[300px] max-w-[calc(100vw-24px)] rounded-card border border-line-strong bg-ink-900 p-1.5 shadow-overlay"
          >
            {hits.length ? (
              <ul id={list} role="listbox" aria-label="Search results">
                {hits.map((h, i) => (
                  <li
                    key={h.id}
                    id={`${list}-${i}`}
                    role="option"
                    aria-selected={i === at}
                    onPointerEnter={() => setAt(i)}
                    onClick={() => go(h)}
                    className={`flex min-h-9 cursor-pointer items-center justify-between gap-3 rounded-control px-2.5 text-[13px] ${i === at ? "bg-accent-soft text-slate-50" : "text-slate-300"}`}
                  >
                    <span className="truncate">{h.label}</span>
                    <span className="shrink-0 text-[11.5px] text-slate-500">{h.kind}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-2.5 py-2 text-[12.5px] leading-relaxed text-slate-400">
                Nothing in HUMANX matches “{term.trim()}”. Check the spelling, or search MedlinePlus and PubMed in the Library.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
