"use client";

import { useEffect, useRef, useState } from "react";
import type { ThingKind } from "@/components/street-things";
import css from "./3d/stage.module.css";

// One wide road winding down the landing page, behind the sections. It never
// runs straight: it bends beside the middle of a section and sweeps across in
// the gap before the next one (tall sections get extra bends). Cards may cover
// it: it is a single smooth curve, so it comes out where the eye expects it.
// It measures the page and is redrawn when the page changes size (a question
// opening, a phone turning). It belongs directly inside the element holding
// the sections.
type Spot = { kind: ThingKind; x: number; y: number; size: number };
type Drawn = { w: number; d: string; spots: Spot[] };

// what stands in the gaps between sections, and beside them on wide screens
const GAPS: ThingKind[] = ["lamp", "scooter", "tree", "laundry", "sign"];
const SIDES: ThingKind[] = ["mailbox", "tree", "house"]; // the FAQ has company of its own
const SIZE: Record<ThingKind, number> = { lamp: 128, tree: 112, house: 128, scooter: 88, laundry: 100, sign: 88, mailbox: 80 };

function draw(page: HTMLElement): Drawn {
  const box = page.getBoundingClientRect();
  const W = box.width, H = box.height, phone = W < 640;
  const parts = [...page.querySelectorAll(":scope > section")].map((s) => ({ top: s.getBoundingClientRect().top - box.top, h: s.getBoundingClientRect().height }));
  const margin = Math.max(phone ? 16 : 24, (W - 1152) / 2); // beside the 1152px of content
  const w = Math.min(84, Math.max(44, W * 0.058));
  const side = Math.max(w / 2 + 10, Math.min(margin - 44, W * 0.07)); // middle of the road in a bend

  // where it crosses: between two sections, and inside the tall ones
  const gaps = parts.slice(1).map((p) => p.top);
  const cross = [0, ...gaps, H];
  for (const p of parts) {
    const n = Math.max(1, Math.round(p.h / (phone ? 800 : 1000)));
    for (let k = 1; k < n; k++) cross.push(p.top + (p.h * k) / n);
  }
  cross.sort((a, b) => a - b);
  const onRight = (y: number) => cross.filter((c) => c < y).length % 2 === 1;

  let x = side, d = `M${x} ${-cross[1] / 2}`;
  cross.forEach((y, i) => {
    const bend = (y + (cross[i + 1] ?? H + 800)) / 2;
    d += `C${x} ${y} ${W - x} ${y} ${W - x} ${bend}`;
    x = W - x;
  });

  // on the side the road is heading for: it is still far below there
  const near = phone ? 40 : Math.max(margin + 40, 66);
  const spots: Spot[] = gaps.map((y, i) => ({ kind: GAPS[i % GAPS.length], x: onRight(y + 1) ? W - near : near, y: y + (phone ? 28 : 34), size: phone ? 0.5 : 0.8 }));
  if (margin >= 110) {
    parts.slice(1, 4).forEach((p, i) => {
      const y = p.top + p.h / 2;
      spots.push({ kind: SIDES[i], x: onRight(y) ? side : W - side, y, size: 0.8 }); // across from the bend
    });
  }
  return { w, d, spots };
}

// A 3D picture standing on the ground at x,y (made in Blender: scripts/3d).
function Thing({ kind, x, y, size }: Spot) {
  const s = SIZE[kind] * size;
  return (
    <g transform={`translate(${x} ${y})`}>
      {kind === "lamp" && <circle cx={-s * 0.08} cy={-s * 0.86} r={s * 0.24} className="moves twinkle fill-street-light" fillOpacity=".25" />}
      <image href={`/landing/3d/road-${kind}.webp`} x={-s / 2} y={-s} width={s} height={s} className={css.thing} />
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
          <path d={road.d} strokeWidth={road.w + 8} className="stroke-lane-edge" />
          <path d={road.d} strokeWidth={road.w} className="stroke-lane" />
          <path d={road.d} strokeWidth={road.w / 24} strokeDasharray={`${road.w * 0.3} ${road.w * 0.36}`} strokeLinecap="round" className="stroke-lane-dash" />
          {road.spots.map((s, i) => <Thing key={i} {...s} />)}
        </>
      )}
    </svg>
  );
}
