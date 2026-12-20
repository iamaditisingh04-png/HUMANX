import type { Schematic } from "@/data/diseaseProfiles";

/**
 * Simple labelled diagrams for comparing healthy and affected tissue.
 * They are teaching schematics — not 3D pathology, not to scale — and say so in their caption.
 */
const C = {
  lumen: "#0b0d10",
  blood: "#5a1f22",
  wall: "#6e3434",
  intima: "#a35a55",
  plaque: "#d6b46a",
  lining: "#c98f8f",
  inflamed: "#dd7a72",
  muscle: "#8a4d4d",
  mucus: "#9fb7a6",
  fluid: "#c9b27a",
  sub: "#a8706a",
  label: "#94a3b8",
  line: "#475569",
};

function Label({ x, y, tx, ty, children, anchor = "start" }: { x: number; y: number; tx: number; ty: number; children: string; anchor?: "start" | "end" }) {
  return (
    <g>
      <line x1={x} y1={y} x2={tx} y2={ty} stroke={C.line} strokeWidth={0.6} />
      <text x={tx + (anchor === "start" ? 2 : -2)} y={ty + 2.5} fontSize={9} fill={C.label} textAnchor={anchor} fontFamily="ui-sans-serif, system-ui">
        {children}
      </text>
    </g>
  );
}

function Artery({ affected }: { affected: boolean }) {
  return (
    <>
      <defs>
        <clipPath id="artery-lumen">
          <circle cx={70} cy={60} r={32} />
        </clipPath>
      </defs>
      <circle cx={70} cy={60} r={46} fill={C.wall} />
      <circle cx={70} cy={60} r={38} fill={C.intima} />
      <circle cx={70} cy={60} r={32} fill={C.blood} />
      {affected && <circle cx={60} cy={96} r={44} fill={C.plaque} clipPath="url(#artery-lumen)" />}
      <Label x={112} y={50} tx={124} ty={34}>Artery wall</Label>
      {affected ? (
        <>
          <Label x={62} y={82} tx={124} ty={96}>Plaque</Label>
          <Label x={78} y={46} tx={124} ty={62}>Narrowed lumen</Label>
        </>
      ) : (
        <Label x={80} y={60} tx={124} ty={62}>Open lumen</Label>
      )}
    </>
  );
}

function Airway({ affected }: { affected: boolean }) {
  return (
    <>
      <circle cx={70} cy={60} r={46} fill="#3a2a2a" />
      <circle cx={70} cy={60} r={affected ? 36 : 40} fill="none" stroke={C.muscle} strokeWidth={affected ? 8 : 4} />
      <circle cx={70} cy={60} r={affected ? 32 : 35} fill={affected ? C.inflamed : C.lining} />
      {affected ? (
        <>
          <ellipse cx={70} cy={60} rx={13} ry={10} fill={C.lumen} />
          <circle cx={65} cy={63} r={3} fill={C.mucus} />
          <circle cx={74} cy={57} r={2.4} fill={C.mucus} />
          <Label x={104} y={54} tx={124} ty={30}>Smooth muscle tightened</Label>
          <Label x={96} y={70} tx={124} ty={62}>Swollen lining</Label>
          <Label x={74} y={58} tx={124} ty={94}>Mucus in narrowed airway</Label>
        </>
      ) : (
        <>
          <circle cx={70} cy={60} r={30} fill={C.lumen} />
          <Label x={108} y={50} tx={124} ty={30}>Smooth muscle</Label>
          <Label x={103} y={66} tx={124} ty={62}>Airway lining</Label>
          <Label x={80} y={62} tx={124} ty={94}>Open airway</Label>
        </>
      )}
    </>
  );
}

const SACS: [number, number][] = [
  [44, 44],
  [74, 36],
  [100, 52],
  [40, 76],
  [70, 70],
  [96, 86],
];

function Alveoli({ affected }: { affected: boolean }) {
  return (
    <>
      <path d="M20 100 C 40 60, 60 110, 80 58 S 110 30, 124 70" fill="none" stroke={C.blood} strokeWidth={4} opacity={0.8} />
      {SACS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={15} fill={affected && i % 2 === 0 ? C.fluid : C.lumen} fillOpacity={affected && i % 2 === 0 ? 0.85 : 1} stroke={C.lining} strokeWidth={1.4} />
      ))}
      <Label x={22} y={98} tx={8} ty={112}>Capillary</Label>
      {affected ? <Label x={110} y={52} tx={126} ty={30}>Fluid-filled air sacs</Label> : <Label x={110} y={52} tx={126} ty={30}>Air-filled air sacs</Label>}
    </>
  );
}

function GutWall({ affected }: { affected: boolean }) {
  const layers = [
    { y: 26, h: 5, fill: C.mucus, label: "Mucus layer" },
    { y: 31, h: 18, fill: C.lining, label: "Lining (mucosa)" },
    { y: 49, h: 16, fill: C.sub, label: "Submucosa" },
    { y: 65, h: 30, fill: C.wall, label: "Muscle layers" },
  ];
  return (
    <>
      {layers.map((l) => (
        <rect key={l.label} x={10} y={l.y} width={104} height={l.h} fill={l.fill} />
      ))}
      {affected && <path d="M46 26 L 78 26 L 70 58 L 54 58 Z" fill={C.lumen} />}
      {layers.map((l) => (
        <Label key={l.label} x={114} y={l.y + l.h / 2} tx={124} ty={l.y + l.h / 2}>
          {l.label}
        </Label>
      ))}
      <text x={12} y={18} fontSize={9} fill={C.label} fontFamily="ui-sans-serif, system-ui">
        Stomach / duodenal space
      </text>
      {affected && <Label x={62} y={50} tx={40} ty={108} anchor="end">Ulcer</Label>}
    </>
  );
}

const DRAW: Record<Schematic, (p: { affected: boolean }) => React.ReactElement> = { artery: Artery, airway: Airway, alveoli: Alveoli, "gut-wall": GutWall };
const TITLE: Record<Schematic, string> = { artery: "Artery cross-section", airway: "Airway cross-section", alveoli: "Air sacs (alveoli)", "gut-wall": "Stomach / duodenal wall" };

export function DiseaseSchematic({ kind, affected, diseaseName }: { kind: Schematic; affected: boolean; diseaseName: string }) {
  const Draw = DRAW[kind];
  const label = `${TITLE[kind]} — ${affected ? `with ${diseaseName}` : "healthy"}`;
  return (
    <figure className="rounded-control border border-line bg-ink-950 p-2">
      <svg viewBox="0 0 250 120" role="img" aria-label={`Schematic: ${label}`} className="h-auto w-full">
        <Draw affected={affected} />
      </svg>
      <figcaption className="mt-1.5 flex flex-col gap-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-slate-500">
        <span>{label}</span>
        <span className="text-amber-200/70">Schematic illustration · not to scale</span>
      </figcaption>
    </figure>
  );
}
