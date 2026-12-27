"use client";

import { useEffect, useRef, useState } from "react";

// One wide road winding down the middle of the landing page, behind the
// sections, so both sides of the page stay calm. It never runs straight: it
// bends a little left and right of the middle, and leans the most in the gaps
// between two sections, where it is seen. Cards may cover it: it is a single
// smooth curve, so it comes out where the eye expects it. Before the prices it
// turns off to the last card and ends under it (phones show one card).
// It measures the page and is redrawn when the page changes size (a question
// opening, a phone turning). It belongs directly inside the element holding
// the sections.
type Spot = { x: number; y: number; size: number };
type Drawn = { w: number; d: string; spots: Spot[] };

const LAMP = 128; // how tall a street lamp stands

function draw(page: HTMLElement): Drawn {
  const box = page.getBoundingClientRect();
  const W = box.width, phone = W < 640;
  const all = [...page.querySelectorAll<HTMLElement>(":scope > section")];
  const last = all.findIndex((s) => s.id === "harga");
  const card = [...all[last].querySelectorAll<HTMLElement>("[data-plan]")].filter((c) => c.offsetWidth).at(-1)!.getBoundingClientRect();
  const H = all[last].getBoundingClientRect().top - box.top;
  const end = { x: card.left - box.left + card.width / 2, y: card.top - box.top + 70 };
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

  // Beside the road in each gap, on the side it comes from.
  const size = phone ? 0.45 : 0.62;
  const spots: Spot[] = gaps.map((y) => {
    const right = cross.indexOf(y) % 2 === 0; // it leans to the right here
    return { x: mid + (right ? 1 : -1) * (w / 2 + 34 * size), y: y + (phone ? 32 : 42), size };
  });
  return { w, d, spots };
}

// A street lamp standing on the ground at x,y (made in Blender: scripts/3d).
// At night it is on: a soft halo and a pool of light on the road (.lamp-pool).
function Lamp({ x, y, size }: Spot) {
  const s = LAMP * size;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="lamp-pool">
        <ellipse cx={-s * 0.1} cy={s * 0.02} rx={s * 1.25} ry={s * 0.42} fill="url(#lamp-pool)" />
        <circle cx={-s * 0.08} cy={-s * 0.84} r={s * 0.72} fill="url(#lamp-pool)" />
      </g>
      <circle cx={-s * 0.08} cy={-s * 0.86} r={s * 0.24} className="moves twinkle fill-street-light" fillOpacity=".25" />
      <image href="/landing/3d/road-lamp.webp" x={-s / 2} y={-s} width={s} height={s} />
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
  return (
    <svg ref={svg} aria-hidden="true" fill="none" className="pointer-events-none absolute inset-0 -z-10 h-full w-full [mask-image:linear-gradient(transparent,black_10rem)]">
      {road && (
        <>
          <radialGradient id="lamp-pool">
            <stop offset="0" stopColor="#ffc978" stopOpacity=".42" />
            <stop offset=".5" stopColor="#ffb75e" stopOpacity=".13" />
            <stop offset="1" stopColor="#ffb75e" stopOpacity="0" />
          </radialGradient>
          <path d={road.d} strokeWidth={road.w + 8} className="stroke-lane-edge" />
          <path d={road.d} strokeWidth={road.w} className="stroke-lane" />
          <path d={road.d} strokeWidth={road.w / 24} strokeDasharray={`${road.w * 0.3} ${road.w * 0.36}`} strokeLinecap="round" className="stroke-lane-dash" />
          {road.spots.map((s, i) => <Lamp key={i} {...s} />)}
        </>
      )}
    </svg>
  );
}
