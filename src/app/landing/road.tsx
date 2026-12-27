"use client";

import { useEffect, useRef, useState } from "react";

// One wide road winding down the middle of the landing page, behind the
// sections, so both sides of the page stay calm. It never runs straight: it
// bends a little left and right of the middle, and leans the most in the gaps
// between two sections, where it is seen. Cards may cover it: it is a single
// smooth curve, so it comes out where the eye expects it. It leads to "Meet the
// maker" and ends under its card, at the form that says "Ready to check in?".
// It measures the page and is redrawn when the page changes size (a question
// opening, a phone turning). It belongs directly inside the element holding
// the sections.
type Kind = "lamp" | "bicycle" | "rack" | "scooter" | "mailbox" | "tree" | "gallon" | "pot" | "cat" | "cart" | "gas" | "bench" | "sign";
type Spot = { kind: Kind; x: number; y: number; size: number };
type Drawn = { w: number; d: string; grass: string; stones: string; holes: { x: number; y: number }[]; crossing: string; spots: Spot[]; quiet: [number, number] };

const TALL = 128; // how tall a street lamp stands
// The pictures are square and stand on their bottom edge: how big each is next to the lamp.
const SIZE: Record<Kind, number> = { lamp: 1, bicycle: 0.82, rack: 0.84, scooter: 0.76, mailbox: 0.52, tree: 0.9, gallon: 0.3, pot: 0.36, cat: 0.34, cart: 0.98, gas: 0.28, bench: 0.62, sign: 0.66 };
// What stands in each gap between two sections, from the top of the page down:
// how far from the road's edge (- is left of it) and how much lower than the
// lamp. Phones have less room, so they show the lamp and the first thing only.
const GAPS: [Kind, number, number][][] = [
  [["lamp", 34, 0], ["mailbox", -58, 8], ["tree", 100, 4]],
  [["lamp", -34, 0], ["bicycle", -112, 10], ["pot", 46, 4]],
  [["lamp", 34, 0], ["rack", -92, 10], ["gallon", 82, 6]],
  [["lamp", -34, 0], ["scooter", 74, 10], ["cat", -84, 6]],
  [["lamp", 34, 0], ["cart", -104, 10], ["gas", 84, 6]],
  [["lamp", -34, 0], ["bench", -112, 8], ["sign", 62, 6]],
];

function draw(page: HTMLElement): Drawn {
  const box = page.getBoundingClientRect();
  const W = box.width, phone = W < 640;
  const all = [...page.querySelectorAll<HTMLElement>(":scope > section")];
  const last = all.findIndex((s) => s.id === "tentang");
  const card = all[last].querySelector<HTMLElement>(".slab")!.getBoundingClientRect();
  const H = all[last].getBoundingClientRect().top - box.top;
  // under the form's half of the card; on a phone the two halves are stacked
  const end = { x: card.left - box.left + card.width * (W < 1024 ? 0.5 : 0.73), y: card.top - box.top + 70 };
  const parts = all.slice(0, last).map((s) => ({ top: s.getBoundingClientRect().top - box.top, h: s.getBoundingClientRect().height }));
  const w = Math.min(84, Math.max(44, W * 0.058));
  const mid = W / 2, sway = phone ? W * 0.2 : Math.min(190, W * 0.13); // how far it bends from the middle

  // where it crosses the middle: between two sections, and inside the tall ones
  const gaps = parts.slice(1).map((p) => p.top);
  const cross = [0, ...gaps];
  for (const p of parts) {
    const n = Math.max(1, Math.round(p.h / (phone ? 800 : 1000)));
    for (let k = 1; k < n; k++) cross.push(p.top + (p.h * k) / n);
  }
  cross.sort((a, b) => a - b);

  let side = -1, d = `M${mid - sway} ${-cross[1] / 2}`;
  cross.forEach((y, i) => {
    const from = mid + side * sway, to = mid - side * sway, bend = (y + (cross[i + 1] ?? H)) / 2;
    d += `C${from} ${y} ${to} ${y} ${to} ${bend}`;
    side = -side;
    if (i === cross.length - 1) d += `C${to} ${(bend + end.y) / 2} ${end.x} ${(bend + end.y) / 2} ${end.x} ${end.y}`;
  });

  // Walk along it once: where it is at a height, and what grows on its edges.
  const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
  line.setAttribute("d", d);
  const steps: { x: number; y: number }[] = [];
  for (let at = 0, long = line.getTotalLength(); at < long; at += 22) steps.push(line.getPointAtLength(at));
  const xAt = (y: number) => (steps.find((p) => p.y >= y) ?? steps[steps.length - 1]).x;
  const n = (v: number) => v.toFixed(1);
  let grass = "", stones = "";
  const holes: { x: number; y: number }[] = [];
  // only in the open stretches between two sections: never behind small print
  const open = (y: number) => [...gaps, H].some((g) => y > g - (phone ? 40 : 100) && y < g + (phone ? 34 : 60));
  steps.forEach((p, i) => {
    const q = steps[i + 1], luck = (Math.sin(i * 12.9898) * 43758.5453) % 1; // the same on every visit
    if (q && open(p.y) && i % 9 === 4) holes.push({ x: p.x + w * 0.24, y: p.y });
    if (!q || !open(p.y) || i % 2) return;
    const l = Math.hypot(q.x - p.x, q.y - p.y), edge = (i % 2 ? 1 : -1) * (w / 2 + 7 + Math.abs(luck) * 9);
    const x = p.x - ((q.y - p.y) / l) * edge, y = p.y + ((q.x - p.x) / l) * edge;
    if (luck > 0.35) stones += `M${n(x)} ${n(y)}h.01`;
    else grass += `M${n(x - 3)} ${n(y)}l-3-6M${n(x)} ${n(y)}v-9M${n(x + 3)} ${n(y)}l3-6`;
  });

  // Things stand beside the road, wherever it runs at that height.
  const unit = phone ? 0.45 : 0.7, foot = phone ? 32 : 46;
  const spots = [...gaps, H].flatMap((gap, i) => (GAPS[i] ?? []).slice(0, phone ? 2 : 3).map(([kind, off, down]) => {
    const y = gap + foot + down * unit;
    return { kind, x: xAt(y) + Math.sign(off) * (w / 2) + off * (phone ? 0.5 : 0.8), y, size: TALL * unit * SIZE[kind] };
  }));
  // a zebra crossing in front of the card (on a phone words stand there)
  const y = end.y - 128, x = xAt(y), turn = Math.atan2(xAt(y + 40) - xAt(y - 40), 80);
  const crossing = phone ? "" : `translate(${n(x)} ${n(y)}) rotate(${n((-turn * 180) / Math.PI)})`;
  // behind the glass price cards and the notes under them the road steps back
  const prices = parts[parts.length - 2];
  const quiet: [number, number] = [prices.top + 70, prices.top + prices.h - 70];
  return { quiet, w, d, grass, stones, holes, crossing, spots };
}

// Made in Blender (scripts/3d). At night the lamp is on: a soft halo and a pool
// of light on the ground (.lamp-pool), and the rest stands a little darker.
function Thing({ kind, x, y, size: s }: Spot) {
  const picture = <image href={`/landing/3d/road-${kind}.webp`} x={-s / 2} y={-s} width={s} height={s} className={kind === "lamp" ? undefined : "by-road"} />;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      {kind === "lamp" ? (
        <>
          <g className="lamp-pool">
            <ellipse cx={-s * 0.1} cy={s * 0.02} rx={s * 1.25} ry={s * 0.42} fill="url(#lamp-pool)" />
            <circle cx={-s * 0.08} cy={-s * 0.84} r={s * 0.72} fill="url(#lamp-pool)" />
          </g>
          <circle cx={-s * 0.08} cy={-s * 0.86} r={s * 0.24} className="moves twinkle fill-street-light" fillOpacity=".25" />
        </>
      ) : <ellipse cy={-s * 0.03} rx={s * 0.46} ry={s * 0.07} className="ground-shade" />}
      {picture}
    </g>
  );
}

export function WindingRoad() {
  const svg = useRef<SVGSVGElement>(null);
  const [road, setRoad] = useState<Drawn | null>(null);
  useEffect(() => {
    const page = svg.current?.parentElement;
    if (!page) return;
    const seen = new ResizeObserver(() => {
      if (page.offsetWidth) setRoad(draw(page)); // hidden: nothing to measure
    });
    seen.observe(page);
    return () => seen.disconnect();
  }, []);
  const w = road?.w ?? 0, dash = w * 0.3, rest = w * 0.36;
  return (
    <svg ref={svg} aria-hidden="true" fill="none" className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
      style={road ? { maskImage: `linear-gradient(transparent, #000 10rem, #000 ${road.quiet[0]}px, rgb(0 0 0 / 0.3) ${road.quiet[0] + 70}px, rgb(0 0 0 / 0.3) ${road.quiet[1] - 70}px, #000 ${road.quiet[1]}px)` } : undefined}>
      {road && (
        <>
          <radialGradient id="lamp-pool">
            <stop offset="0" stopColor="#ffc978" stopOpacity=".42" />
            <stop offset=".5" stopColor="#ffb75e" stopOpacity=".13" />
            <stop offset="1" stopColor="#ffb75e" stopOpacity="0" />
          </radialGradient>
          <path d={road.grass} strokeWidth="1.6" strokeLinecap="round" className="stroke-lane-grass" />
          <path d={road.stones} strokeWidth="5" strokeLinecap="round" className="stroke-lane-edge" />
          <path d={road.d} strokeWidth={w + 8} className="stroke-lane-edge" />
          <path d={road.d} strokeWidth={w} className="stroke-lane" />
          <path d={road.d} strokeWidth={w / 24} strokeDasharray={`${dash} ${rest}`} strokeLinecap="round" className="stroke-lane-dash" />
          {/* road studs that light up, one in every fourth space between the dashes */}
          <path d={road.d} strokeWidth={w * 0.2} strokeDasharray={`0 ${4 * (dash + rest)}`} strokeDashoffset={-(dash + rest / 2)} strokeLinecap="round" className="stroke-lane-stud" strokeOpacity=".16" />
          <path d={road.d} strokeWidth={w * 0.075} strokeDasharray={`0 ${4 * (dash + rest)}`} strokeDashoffset={-(dash + rest / 2)} strokeLinecap="round" className="stroke-lane-stud" />
          {road.holes.map((h) => <g key={h.y} className="stroke-lane-edge" strokeWidth="1.5"><circle cx={h.x} cy={h.y} r={w * 0.1} className="fill-lane-edge" /><path d={`M${h.x - w * 0.06} ${h.y - 3}h${w * 0.12}m${-w * 0.12} 6h${w * 0.12}`} /></g>)}
          {road.crossing && (
            <g transform={road.crossing} className="fill-lane-zebra">
              {[-2, -1, 0, 1, 2].map((k) => <rect key={k} x={(k * w) / 5.6 - w / 22} y={-w * 0.2} width={w / 11} height={w * 0.4} rx="1.5" />)}
            </g>
          )}
          {road.spots.map((s, i) => <Thing key={i} {...s} />)}
        </>
      )}
    </svg>
  );
}
