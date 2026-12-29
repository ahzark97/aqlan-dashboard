"use client";

import { useEffect, useRef, useState } from "react";
import { LampLight, RoadThing, type RoadKind, type RoadSpot } from "@/components/road-thing";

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
type Drawn = { w: number; d: string; grass: string; stones: string; holes: { x: number; y: number }[]; crossing: string; spots: Spot[]; quiet: string; kerbs: string; prints: { x: number; y: number }[]; walk: number; puddle: { x: number; y: number }; flowers: { x: number; y: number }[] };

const TALL = 128; // how tall a street lamp stands
// The pictures are square and stand on their bottom edge: how big each is next to the lamp.
const SIZE: Record<Kind, number> = { lamp: 1, bicycle: 0.82, rack: 0.84, scooter: 0.76, mailbox: 0.52, tree: 0.9, gallon: 0.3, pot: 0.36, cat: 0.34, cart: 0.98, gas: 0.28, bench: 0.62, sign: 0.66, sandals: 0.27, parcel: 0.36 };
// What would like to stand in each gap between two sections, from the top of the
// page down, and how far from the road's edge (- is left of it). Each stands
// where nothing touches it (see "room" below); what finds no such place stays
// away. Phones have less room, so they show the first two only. The last gap is
// the maker's front door: a parcel, sandals, a pot, and the cat that lives there.
const GAPS: [Kind, number][][] = [
  [["lamp", 34], ["mailbox", -64], ["tree", 104]],
  [["lamp", -34], ["bicycle", -112], ["pot", 52]],
  [["lamp", 34], ["rack", 150], ["gallon", -60]],
  [["lamp", -34], ["scooter", 96], ["cat", -96]],
  [["cart", 110], ["gas", -60]],
  [["lamp", -34], ["bench", -120], ["sign", 70]],
  [["lamp", 30], ["sign", 46], ["parcel", 76], ["pot", 118], ["cat", -46], ["sandals", -44]],
];
const DOOR = GAPS.length - 1;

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
  for (const el of page.querySelectorAll<HTMLElement>(":is([data-solid], .slab, .glass, .key, .in-app, [role=tablist])")) if (!el.closest("details:not([open]) > :not(summary)")) add(el);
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

  // Each bend is drawn, and walked along in steps of about 22 px: where the road
  // is at a height, and what grows on its edges. (Asking the browser for points
  // on the line took a slow phone a third of a second, this takes nothing.)
  let side = -1, at: [number, number] = [mid - sway, -cross[1] / 2], d = `M${at[0]} ${at[1]}`;
  const steps: { x: number; y: number }[] = [];
  const bendTo = (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => {
    const [x0, y0] = at, many = Math.max(2, Math.round(Math.hypot(x - x0, y - y0) / 21));
    d += `C${x1} ${y1} ${x2} ${y2} ${x} ${y}`;
    for (let k = 0; k < many; k++) {
      const t = k / many, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
      steps.push({ x: a * x0 + b * x1 + c * x2 + e * x, y: a * y0 + b * y1 + c * y2 + e * y });
    }
    at = [x, y];
  };
  cross.forEach((y, i) => {
    const from = mid + side * sway, to = mid - side * sway, bend = (y + (cross[i + 1] ?? H)) / 2;
    bendTo(from, y, to, y, to, bend);
    side = -side;
    if (i === cross.length - 1) bendTo(to, (bend + end.y) / 2, end.x, (bend + end.y) / 2, end.x, end.y);
  });
  steps.push({ x: end.x, y: end.y });
  // the road only goes down, so a table of heights answers "where is it at y"
  const table: number[] = [], EVERY = 6;
  for (let i = 0, y = 0; y <= end.y; y += EVERY) {
    while (i < steps.length - 2 && steps[i + 1].y < y) i++;
    const p = steps[i], q = steps[i + 1], f = q.y === p.y ? 0 : Math.min(1, Math.max(0, (y - p.y) / (q.y - p.y)));
    table.push(p.x + (q.x - p.x) * f);
  }
  const xAt = (y: number) => {
    const k = Math.min(table.length - 1.001, Math.max(0, y / EVERY)), i = Math.floor(k);
    return table[i] + (table[i + 1] - table[i]) * (k - i);
  };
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

  // The last stretch, up to the maker's door, is looked after: painted kerbs, a
  // puddle that catches the light, a few flowers, and a cat has crossed.
  const from = H - (phone ? 26 : 50), till = end.y - 16;
  const edge = (y: number, off: number) => {
    const lean = Math.atan2(xAt(y + 12) - xAt(y - 12), 24);
    return { x: xAt(y) + Math.cos(lean) * off, y: y - Math.sin(lean) * off };
  };
  let kerbs = "";
  for (const by of [-1, 1]) for (let y = from, first = true; y <= till; y += 8, first = false) {
    const p = edge(y, by * (w / 2 + 2));
    kerbs += `${first ? "M" : "L"}${n(p.x)} ${n(p.y)}`;
  }
  const paws = phone ? H + 4 : end.y - 118, walk = phone ? -8 : -14;
  const prints = [-0.4, -0.23, -0.06, 0.11, 0.28, 0.44].map((k, i) => {
    const p = edge(paws + k * w * 0.3, k * w);
    return { x: p.x, y: p.y + (i % 2 ? w * 0.05 : -w * 0.05) };
  });
  const puddle = edge(phone ? H - 12 : H - 8, -w * 0.24);
  const flowers = (phone ? [[0.3, 9], [0.76, 9]] : [[0.18, 13], [0.3, 19], [0.42, 12], [0.62, 17]]).map(([k, far]) => edge(from + (till - from) * k, w / 2 + far));

  // Things stand beside the road, wherever it runs at that height: as close to
  // the middle of the gap as they can without touching words, cards or each other.
  const unit = phone ? 0.36 : 0.7, clear = phone ? 8 : 16, taken = filled(page);
  const spots: Spot[] = [...gaps, H].flatMap((gap, i) => {
    const near = taken.filter((t) => t.b > gap - 260 && t.t < gap + 260); // the only ones worth asking about
    return (GAPS[i] ?? []).slice(0, i === DOOR ? 6 : phone ? 2 : 3).flatMap(([kind, off]) => {
    const size = TALL * unit * SIZE[kind];
    // at the door they share the lamp's ground, elsewhere each has its middle in the gap
    const ground = i === DOOR ? gap + (phone ? 14 : 34) : gap + size / 2;
    let best: { x: number; y: number; cost: number; box: Box } | null = null;
    for (const go of i === DOOR ? [1, 1.35, 1.8, 2.4] : [1, 1.35, 1.8, 2.4, -1, -1.35, -1.8]) for (let down = -70; down <= (phone ? 70 : 130); down += 6) {
      const y = ground + down, side = Math.sign(off * go);
      const x = xAt(y) + side * (w / 2) + off * go * (phone ? 0.5 : 0.8);
      const cost = Math.abs(down) + (Math.abs(go) - 1) * 60 + (go < 0 ? 45 : 0);
      const at = { l: x - size * 0.46, r: x + size * 0.46, t: y - size, b: y };
      if (at.l < 8 || at.r > W - 8 || (best && best.cost <= cost)) continue;
      // nor may it stand on the road, which bends away under it
      if (Math.abs(xAt(y - size * 0.3) - x) < w / 2 + 10 || Math.abs(xAt(y + 6) - x) < w / 2 + 10) continue;
      if (near.some((t) => touch(at, t, i === DOOR ? 6 : kind === "lamp" ? clear * 0.6 : clear))) continue;
      best = { x, y, cost, box: at };
    }
    if (!best) return [];
    near.push(best.box);
    return [{ kind, x: best.x, y: best.y, size }];
    });
  });
  const crossing = phone ? "" : `translate(${n(x)} ${n(y)}) rotate(${n((-turn * 180) / Math.PI)})`;
  // behind the glass price cards the road steps back
  const prices = page.querySelector("#harga")!.getBoundingClientRect(), top = prices.top - box.top, low = top + prices.height;
  const stops = [[top + 90, 1], [top + 170, 0.3], [low - 170, 0.3], [low - 90, 1]];
  const quiet = stops.map(([y, a]) => `rgb(0 0 0 / ${a}) ${Math.round(y)}px`).join(",");
  return { quiet, w, d, grass, stones, holes, crossing, spots, kerbs, prints, walk, puddle, flowers };
}

const PUDDLE = "M-17 1C-18 -5 -8 -7 0 -6S17 -6 17 -1 10 6 2 5 -16 6 -17 1Z";
const PAW = "M0 3.2c-2.6 0 -3.4 -1.6 -2.2 -3S-.8 -1.6 0 -1.6 1.4 -1.2 2.2 .2 2.6 3.2 0 3.2ZM-3.6 -1.4a1 1.4 0 1 0 .01 0ZM-1.3 -3.4a1 1.5 0 1 0 .01 0ZM1.3 -3.4a1 1.5 0 1 0 .01 0ZM3.6 -1.4a1 1.4 0 1 0 .01 0Z";
const FLOWERS = ["#eda6ae", "#f0cd85", "#fbf8f2"];

export function WindingRoad() {
  const svg = useRef<SVGSVGElement>(null);
  const [road, setRoad] = useState<Drawn | null>(null);
  useEffect(() => {
    const page = svg.current?.parentElement;
    if (!page) return;
    // At once the first time; after that when the page has stopped growing (a
    // question folding open), so a slow phone redraws once and not every frame.
    let wait = 0, first = true;
    const redraw = () => {
      if (page.offsetWidth) setRoad(draw(page)); // hidden: nothing to measure
    };
    const seen = new ResizeObserver(() => {
      clearTimeout(wait);
      if (first) redraw();
      else wait = window.setTimeout(redraw, 90);
      first = false;
    });
    seen.observe(page);
    return () => {
      clearTimeout(wait);
      seen.disconnect();
    };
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
          <path d={road.kerbs} strokeWidth="3" strokeDasharray="9 9" className="stroke-lane-kerb" />
          <g transform={`translate(${road.puddle.x.toFixed(1)} ${road.puddle.y.toFixed(1)}) rotate(-6)`}>
            <path d={PUDDLE} transform={`scale(${(w / 84).toFixed(2)})`} className="fill-lane-water" />
            <path d="M-9 -1q7 -3.5 15 -1" transform={`scale(${(w / 84).toFixed(2)})`} strokeWidth="1.4" strokeLinecap="round" className="stroke-lane-stud" strokeOpacity=".7" />
          </g>
          <g className="fill-lane-kerb">
            {road.prints.map((p) => <path key={p.x} d={PAW} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${90 + road.walk}) scale(${(w / 84).toFixed(2)})`} />)}
          </g>
          {road.flowers.map((f, i) => (
            <g key={f.y} transform={`translate(${f.x.toFixed(1)} ${f.y.toFixed(1)})`}>
              <path d={i % 2 ? "M0 0v-7" : "M0 0q1 -5 -1 -9"} strokeWidth="1.3" strokeLinecap="round" className="stroke-lane-grass" />
              <circle cx={i % 2 ? 0 : -1} cy={i % 2 ? -8 : -10} r="2.2" fill={FLOWERS[i % FLOWERS.length]} className="by-road" />
            </g>
          ))}
          {road.spots.map((s, i) => <RoadThing key={i} {...s} />)}
        </>
      )}
    </svg>
  );
}
