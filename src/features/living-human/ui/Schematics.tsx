"use client";

import { useRef } from "react";
import { simRuntime } from "../simStore";
import { useRaf } from "./Readouts";

/**
 * Microscopic processes the 3D model cannot show (alveoli, synapses, sarcomeres), drawn as
 * labelled schematics and synchronised with the simulation clock.
 */

function Frame({ title, caption, children }: { title: string; caption: string; children: React.ReactNode }) {
  return (
    <figure className="rounded-control border border-line bg-ink-950/60 p-3">
      <figcaption className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
        <span>{title}</span>
        <span className="text-slate-600">Schematic · not to scale</span>
      </figcaption>
      {children}
      <p className="mt-2 text-[11px] leading-snug text-slate-500">{caption}</p>
    </figure>
  );
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Alveolus over a capillary: O₂ diffuses in, CO₂ out, red cells load oxygen as they pass. */
export function AlveolusSchematic() {
  const sac = useRef<SVGEllipseElement>(null);
  const o2 = useRef<(SVGCircleElement | null)[]>([]);
  const co2 = useRef<(SVGCircleElement | null)[]>([]);
  const rbc = useRef<(SVGEllipseElement | null)[]>([]);
  useRaf(() => {
    const t = simRuntime.time;
    const v = simRuntime.breath.volume;
    sac.current?.setAttribute("rx", String(62 + v * 8));
    sac.current?.setAttribute("ry", String(40 + v * 5));
    o2.current.forEach((el, i) => {
      if (!el) return;
      const k = (t * 0.35 + i / 6) % 1;
      el.setAttribute("cx", String(70 + i * 22 + Math.sin(i * 3) * 4));
      el.setAttribute("cy", String(lerp(52, 118, k)));
      el.setAttribute("opacity", String(Math.sin(Math.PI * k)));
    });
    co2.current.forEach((el, i) => {
      if (!el) return;
      const k = (t * 0.3 + i / 4 + 0.13) % 1;
      el.setAttribute("cx", String(84 + i * 30));
      el.setAttribute("cy", String(lerp(118, 52, k)));
      el.setAttribute("opacity", String(Math.sin(Math.PI * k)));
    });
    rbc.current.forEach((el, i) => {
      if (!el) return;
      const k = (t * 0.12 + i / 5) % 1;
      const x = lerp(-10, 250, k);
      el.setAttribute("cx", String(x));
      // Colour follows oxygen loading along the capillary (diagram convention: blue → red).
      const ox = Math.min(1, Math.max(0, (x - 40) / 150));
      const r = Math.round(lerp(95, 210, ox));
      const g = Math.round(lerp(116, 84, ox));
      const b = Math.round(lerp(212, 76, ox));
      el.setAttribute("fill", `rgb(${r},${g},${b})`);
    });
  });
  return (
    <Frame
      title="Alveolus · gas exchange"
      caption="O₂ diffuses from alveolar air (P(O₂) ≈ 104 mm Hg) into capillary blood (≈ 40 mm Hg); CO₂ diffuses the other way (≈ 45 → 40 mm Hg). Exchange is continuous; breathing keeps refreshing the alveolar air."
    >
      <svg viewBox="0 0 240 150" className="h-auto w-full" role="img" aria-label="Schematic of gas exchange between an alveolus and a capillary">
        <ellipse ref={sac} cx="120" cy="60" rx="62" ry="40" fill="rgba(101,214,232,0.07)" stroke="rgba(101,214,232,0.5)" strokeWidth="1" />
        <text x="120" y="30" textAnchor="middle" className="fill-slate-400 text-[10px]">alveolar air</text>
        <rect x="0" y="108" width="240" height="22" rx="11" fill="rgba(210,84,76,0.08)" stroke="rgba(210,84,76,0.35)" />
        <text x="232" y="144" textAnchor="end" className="fill-slate-500 text-[7.5px]">capillary → to pulmonary vein</text>
        {Array.from({ length: 5 }, (_, i) => (
          <ellipse key={i} ref={(el) => void (rbc.current[i] = el)} cx="0" cy="119" rx="9" ry="5" opacity="0.9" />
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <circle key={i} ref={(el) => void (o2.current[i] = el)} r="2.6" fill="#e8eef5" />
        ))}
        {Array.from({ length: 4 }, (_, i) => (
          <circle key={i} ref={(el) => void (co2.current[i] = el)} r="2.6" fill="#9aa3b5" stroke="#cfd6e2" strokeWidth="0.6" />
        ))}
        <g className="text-[7.5px]">
          <circle cx="12" cy="12" r="2.6" fill="#e8eef5" />
          <text x="19" y="15" className="fill-slate-400">O₂ in</text>
          <circle cx="12" cy="24" r="2.6" fill="#9aa3b5" stroke="#cfd6e2" strokeWidth="0.6" />
          <text x="19" y="27" className="fill-slate-400">CO₂ out</text>
        </g>
      </svg>
    </Frame>
  );
}

/** Chemical synapse: vesicles release neurotransmitter when the impulse arrives. */
export function SynapseSchematic() {
  const vesicles = useRef<(SVGCircleElement | null)[]>([]);
  const nt = useRef<(SVGCircleElement | null)[]>([]);
  const receptor = useRef<SVGRectElement>(null);
  const ca = useRef<SVGTextElement>(null);
  useRaf(() => {
    const p = simRuntime.synapsePulse;
    vesicles.current.forEach((el, i) => {
      if (!el) return;
      const docked = i < 3;
      el.setAttribute("cy", String(docked ? lerp(52, 60, p) : 34 + (i % 2) * 8));
      el.setAttribute("opacity", String(docked ? 1 - p * 0.8 : 0.9));
    });
    nt.current.forEach((el, i) => {
      if (!el) return;
      el.setAttribute("cy", String(lerp(66, 90, Math.min(1, p * 1.6))));
      el.setAttribute("cx", String(90 + i * 12 + Math.sin(i * 2.3) * 4));
      el.setAttribute("opacity", String(p > 0.02 ? p : 0));
    });
    receptor.current?.setAttribute("fill", `rgba(143,155,232,${0.25 + p * 0.7})`);
    ca.current?.setAttribute("opacity", String(p));
  });
  return (
    <Frame
      title="Chemical synapse"
      caption="When the impulse reaches the axon terminal, Ca²⁺ enters, vesicles fuse with the membrane and release neurotransmitter, which binds receptors on the next cell. At the neuromuscular junction the transmitter is acetylcholine."
    >
      <svg viewBox="0 0 240 120" className="h-auto w-full" role="img" aria-label="Schematic of a chemical synapse releasing neurotransmitter">
        <path d="M60 0 Q60 64 120 64 Q180 64 180 0 Z" fill="rgba(143,211,234,0.08)" stroke="rgba(143,211,234,0.5)" />
        <text x="120" y="16" textAnchor="middle" className="fill-slate-400 text-[10px]">axon terminal (presynaptic)</text>
        <text ref={ca} x="186" y="48" className="fill-[#97e3f0] text-[10px]" opacity="0">Ca²⁺ ↓</text>
        {Array.from({ length: 6 }, (_, i) => (
          <circle key={i} ref={(el) => void (vesicles.current[i] = el)} cx={92 + (i % 3) * 18} cy="40" r="6" fill="rgba(143,211,234,0.15)" stroke="rgba(143,211,234,0.7)" />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <circle key={i} ref={(el) => void (nt.current[i] = el)} r="1.8" fill="#dfe8ff" opacity="0" />
        ))}
        <text x="210" y="82" textAnchor="end" className="fill-slate-500 text-[7.5px]">synaptic cleft</text>
        <rect x="40" y="94" width="160" height="26" rx="4" fill="rgba(143,155,232,0.08)" stroke="rgba(143,155,232,0.45)" />
        <rect ref={receptor} x="80" y="92" width="80" height="4" rx="2" fill="rgba(143,155,232,0.25)" />
        <text x="120" y="111" textAnchor="middle" className="fill-slate-400 text-[10px]">postsynaptic cell · receptors</text>
      </svg>
    </Frame>
  );
}

/** Sarcomere: actin slides over myosin and the Z-discs move together; filaments keep their length. */
export function SarcomereSchematic() {
  const left = useRef<SVGGElement>(null);
  const right = useRef<SVGGElement>(null);
  const heads = useRef<(SVGLineElement | null)[]>([]);
  const ca = useRef<SVGGElement>(null);
  const len = useRef<SVGTextElement>(null);
  useRaf(() => {
    const a = simRuntime.muscle.activation;
    const shift = a * 26;
    left.current?.setAttribute("transform", `translate(${shift} 0)`);
    right.current?.setAttribute("transform", `translate(${-shift} 0)`);
    heads.current.forEach((el, i) => {
      if (!el) return;
      // Cross-bridges flick while active (power strokes), rest upright when relaxed.
      const tilt = a > 0.05 ? Math.sin(simRuntime.time * 14 + i * 1.7) * 5 * a : 0;
      const x = Number(el.dataset.x);
      el.setAttribute("x2", String(x + tilt));
      el.setAttribute("opacity", String(0.35 + a * 0.65));
    });
    ca.current?.setAttribute("opacity", String(a));
    if (len.current) len.current.textContent = `Sarcomere length ${Math.round(100 - a * 22)}% of rest`;
  });
  const myosinHeads = Array.from({ length: 14 }, (_, i) => {
    const x = 78 + (i % 7) * 14;
    const top = i < 7;
    return { x, y1: top ? 55 : 65, y2: top ? 47 : 73 };
  });
  return (
    <Frame
      title="Sarcomere · sliding filaments"
      caption="Ca²⁺ released from the sarcoplasmic reticulum binds troponin. Myosin heads pull actin towards the centre (ATP-powered cross-bridge cycles). The sarcomere shortens, but actin and myosin keep their length."
    >
      <svg viewBox="0 0 240 120" className="h-auto w-full" role="img" aria-label="Schematic of a sarcomere shortening as actin slides along myosin">
        <g ref={left}>
          <rect x="22" y="22" width="3" height="76" fill="#cbd5e1" />
          <text x="23.5" y="16" textAnchor="middle" className="fill-slate-500 text-[7.5px]">Z</text>
          {[34, 46, 74, 86].map((y) => (
            <rect key={y} x="25" y={y - 1} width="82" height="2" rx="1" fill="#e0b46c" />
          ))}
        </g>
        <g ref={right}>
          <rect x="215" y="22" width="3" height="76" fill="#cbd5e1" />
          <text x="216.5" y="16" textAnchor="middle" className="fill-slate-500 text-[7.5px]">Z</text>
          {[34, 46, 74, 86].map((y) => (
            <rect key={y} x="133" y={y - 1} width="82" height="2" rx="1" fill="#e0b46c" />
          ))}
        </g>
        <rect x="70" y="57" width="100" height="6" rx="3" fill="#b87d62" />
        {myosinHeads.map((h, i) => (
          <line key={i} ref={(el) => void (heads.current[i] = el)} data-x={h.x} x1={h.x} y1={h.y1} x2={h.x} y2={h.y2} stroke="#d99b77" strokeWidth="2" strokeLinecap="round" />
        ))}
        <g className="text-[7.5px]">
          <text x="120" y="112" textAnchor="middle" className="fill-slate-400">
            <tspan fill="#e0b46c">actin (thin)</tspan> · <tspan fill="#d99b77">myosin (thick)</tspan>
          </text>
        </g>
        <g ref={ca} opacity="0">
          {[50, 110].map((x) => (
            <text key={x} x={x} y="10" textAnchor="middle" className="fill-[#97e3f0] text-[7.5px]">
              Ca²⁺
            </text>
          ))}
        </g>
        <text ref={len} x="232" y="10" textAnchor="end" className="fill-slate-600 text-[7px]" />
      </svg>
    </Frame>
  );
}
