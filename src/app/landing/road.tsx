"use client";

import { useEffect, useRef, useState } from "react";
import { LampLight, RoadThing, type RoadKind, type RoadSpot } from "@/components/road-thing";
import { WINDOWS } from "./wall-light";

// One wide road winding down the middle of the landing page, behind the
// sections, so both sides of the page stay calm. It never runs straight: it
// bends a little left and right of the middle, and leans the most in the gaps
// between two sections, where it is seen. Cards may cover it: it is a single
// smooth curve, so it comes out where the eye expects it. It leads to "Meet the
// maker" and ends under its card, at the form that says "Ready to check in?".
// It measures the page and is redrawn when the page changes size (a question
// opening, a phone turning). It belongs directly inside the element holding
// the sections.
type Kind = RoadKind;
type Spot = RoadSpot;
type Drawn = { w: number; d: string; grass: string; stones: string; holes: { x: number; y: number }[]; crossing: string; spots: Spot[]; quiet: string };

const TALL = 128; // how tall a street lamp stands
// The pictures are square and stand on their bottom edge: how big each is next to the lamp.
const SIZE: Record<Kind, number> = { lamp: 1, bicycle: 0.82, rack: 0.84, scooter: 0.76, mailbox: 0.52, tree: 0.9, gallon: 0.3, pot: 0.36, cat: 0.34, cart: 0.98, gas: 0.28, bench: 0.62, sign: 0.66 };
// What would like to stand in each gap between two sections, from the top of the
// page down, and how far from the road's edge (- is left of it). Each stands
// where nothing touches it (see "room" below); what finds no such place stays
// away. Phones have less room, so they show the first two only.
const GAPS: [Kind, number][][] = [
  [["lamp", 34], ["mailbox", -64], ["tree", 104]],
  [["lamp", -34], ["bicycle", -112], ["pot", 52]],
  [["lamp", 34], ["rack", 150], ["gallon", -60]],
  [["lamp", -34], ["scooter", 96], ["cat", -96]],
  [["cart", 110], ["gas", -60]],
  [["lamp", -34], ["bench", -120], ["sign", 70]],
  [["lamp", -40], ["cart", -150], ["cat", 60]],
];

type Box = { l: number; r: number; t: number; b: number };
const touch = (a: Box, b: Box, by: number) => a.l < b.r + by && a.r > b.l - by && a.t < b.b + by && a.b > b.t - by;

// Everything on the page there is to read or press, where it comes to rest: some
// of it still has to slide in, so transforms don't count (offsetTop leaves them
// out). A title is as wide as its words, so a thing may stand beside a short one.
function filled(page: HTMLElement): Box[] {
  const out: Box[] = [];
  const add = (el: HTMLElement, text?: boolean) => {
    if (!el.offsetHeight) return;
    let l = 0, t = 0, w = el.offsetWidth;
    for (let e: HTMLElement | null = el; e && e !== page; e = e.offsetParent as HTMLElement | null) { l += e.offsetLeft; t += e.offsetTop; }
    if (text) {
      const line = document.createRange(), own = el.getBoundingClientRect();
      line.selectNodeContents(el);
      const said = line.getBoundingClientRect();
      l += Math.max(0, said.left - own.left);
      w = Math.min(w, said.width);
    }
    out.push({ l, r: l + w, t, b: t + el.offsetHeight });
  };
  for (const el of page.querySelectorAll<HTMLElement>(":is([data-solid], .slab, .glass, .key, .in-app, [role=tablist], table)")) add(el);
  for (const el of page.querySelectorAll<HTMLElement>(":is(h2, p)")) if (!el.closest(".slab, .glass, .in-app")) add(el, true);
  return out;
}

function draw(page: HTMLElement): Drawn {
  const box = page.getBoundingClientRect();
  const W = box.width, phone = W < 640;
  const all = [...page.querySelectorAll<HTMLElement>(":scope > section")];
  const last = all.findIndex((s) => s.id === "tentang");
  const card = all[last].querySelector<HTMLElement>(".slab")!.getBoundingClientRect();
  const H = all[last].getBoundingClientRect().top - box.top;
  // under the form's half of the card; on a phone the two halves are stacked
  const end = { x: card.left - box.left + card.width * (W < 1024 ? 0.5 : 0.73), y: card.top - box.top + 14 };
  const parts = all.slice(0, last).map((s) => ({ top: s.getBoundingClientRect().top - box.top, h: s.getBoundingClientRect().height }));
  const w = Math.min(84, Math.max(44, W * 0.058));
  const mid = W / 2, sway = phone ? W * 0.2 : Math.min(190, W * 0.13); // how far it bends from the middle

  // where it crosses the middle: between two sections, and inside the tall ones
  const gaps = parts.slice(1).map((p) => p.top);
  // (two gaps close together count as one: it can't bend twice in so little room)
  const cross = [0, ...gaps.filter((g, i) => !i || g - gaps[i - 1] > sway * 2)];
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

  // a zebra crossing in front of the card (on a phone words stand there)
  const y = end.y - 72, x = xAt(y), turn = Math.atan2(xAt(y + 40) - xAt(y - 40), 80);

  // Things stand beside the road, wherever it runs at that height: as close to
  // the middle of the gap as they can without touching words, cards or each other.
  const unit = phone ? 0.36 : 0.7, clear = phone ? 8 : 16, taken = filled(page);
  const spots: Spot[] = [...gaps, H].flatMap((gap, i) => (GAPS[i] ?? []).slice(0, phone ? 2 : 3).flatMap(([kind, off]) => {
    const size = TALL * unit * SIZE[kind];
    let best: { x: number; y: number; cost: number; box: Box } | null = null;
    for (const go of [1, 1.35, 1.8, 2.4, -1, -1.35, -1.8]) for (let down = -70; down <= (phone ? 70 : 130); down += 5) {
      const y = gap + size / 2 + down, side = Math.sign(off * go);
      const x = xAt(y) + side * (w / 2) + off * go * (phone ? 0.5 : 0.8);
      const cost = Math.abs(down) + (Math.abs(go) - 1) * 60 + (go < 0 ? 45 : 0);
      const at = { l: x - size * 0.46, r: x + size * 0.46, t: y - size, b: y };
      if (at.l < 8 || at.r > W - 8 || (best && best.cost <= cost)) continue;
      // nor may it stand on the road, which bends away under it
      if (Math.abs(xAt(y - size * 0.3) - x) < w / 2 + 10 || Math.abs(xAt(y + 6) - x) < w / 2 + 10) continue;
      if (taken.some((t) => touch(at, t, kind === "lamp" ? clear * 0.6 : clear))) continue;
      best = { x, y, cost, box: at };
    }
    if (!best) return [];
    taken.push(best.box);
    return [{ kind, x: best.x, y: best.y, size }];
  }));
  const crossing = phone ? "" : `translate(${n(x)} ${n(y)}) rotate(${n((-turn * 180) / Math.PI)})`;
  // Behind the glass price cards the road steps back, and where light from the
  // windows slides by (WINDOWS in wall-light.tsx) it is gone: one at a time.
  const at = page.querySelector("#harga")!.getBoundingClientRect(), top = at.top - box.top, half = top + at.height / 2, low = top + at.height;
  const stops = [[top + 90, 1], [top + 170, 0.3], [half - WINDOWS / 2 - 90, 0.3], [half - WINDOWS / 2 + 30, 0], [half + WINDOWS / 2 - 60, 0], [half + WINDOWS / 2 + 60, 0.3], [low - 170, 0.3], [low - 90, 1]];
  const quiet = stops.map(([y, a]) => `rgb(0 0 0 / ${a}) ${Math.round(y)}px`).join(",");
  return { quiet, w, d, grass, stones, holes, crossing, spots };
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
      style={road ? { maskImage: `linear-gradient(transparent, #000 10rem, ${road.quiet})` } : undefined}>
      {road && (
        <>
          <LampLight />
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
          {road.spots.map((s, i) => <RoadThing key={i} {...s} />)}
        </>
      )}
    </svg>
  );
}
