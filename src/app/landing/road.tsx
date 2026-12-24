"use client";

import { useEffect, useRef, useState } from "react";

// One winding road down the landing page, behind the sections. It swings from
// one edge to the other at a steady rhythm and crosses between two sections
// (and halfway down a very tall one). Cards may cover it: it is one smooth
// curve, so it always comes out where the eye expects it. A few small trees
// and one house stand beside it. It measures the page and is redrawn when the
// page changes size (a question opening, a phone turning). It belongs directly
// inside the element holding the sections.
type Spot = { x: number; y: number; size: number; house?: boolean };
type Drawn = { w: number; d: string; spots: Spot[] };

function draw(page: HTMLElement): Drawn {
  const box = page.getBoundingClientRect();
  const W = box.width, H = box.height, phone = W < 640;
  const parts = [...page.querySelectorAll(":scope > section")].map((s) => s.getBoundingClientRect());
  const margin = Math.max(phone ? 16 : 24, (W - 1152) / 2); // beside the 1152px of content
  const w = phone ? 22 : Math.min(56, Math.max(30, margin * 0.5));
  const side = Math.max(w / 2 + 4, margin / 2, margin - 90); // on a wide screen, stay near the content

  // where it crosses: at the end of each section, and inside the tall ones
  const cross: { y: number; gap: boolean }[] = [];
  parts.forEach((r, i) => {
    const top = r.top - box.top, n = Math.max(1, Math.round(r.height / (phone ? 1000 : 1500)));
    for (let k = 1; k < n; k++) cross.push({ y: top + (r.height * k) / n, gap: false });
    if (i < parts.length - 1) cross.push({ y: top + r.height, gap: true });
  });
  const onRight = (y: number) => cross.filter((c) => c.y < y).length % 2 === 0;

  const longest = Math.min(460, 130 + W * 0.33); // half the height of a crossing
  let x = W - side, y = 0, d = `M${x} 0`;
  cross.forEach((c, i) => {
    const K = Math.min(longest, (c.y - (cross[i - 1]?.y ?? 0)) / 2, ((cross[i + 1]?.y ?? H) - c.y) / 2);
    const nx = W - x;
    d += `L${x} ${Math.max(y, c.y - K)}C${x} ${c.y - K * 0.3} ${nx} ${c.y + K * 0.3} ${nx} ${c.y + K}`;
    x = nx; y = c.y + K;
  });
  d += `L${x} ${Math.max(y, H)}`;

  // a tree in each gap between two sections, on the side the road is heading
  // for; on wide screens also one beside a section, across from the road
  const near = phone ? 34 : Math.max(margin + 30, 60);
  const spots: Spot[] = cross.filter((c) => c.gap).map((c) => ({ x: onRight(c.y + 1) ? W - near : near, y: c.y + (phone ? 6 : 14), size: phone ? 0.36 : 0.6 }));
  if (margin >= 110) {
    parts.slice(1, 5).forEach((r, i) => {
      const at = (r.top + r.bottom) / 2 - box.top;
      spots.push({ x: onRight(at) ? side : W - side, y: at, size: i === 2 ? 0.6 : 0.7, house: i === 2 });
    });
  }
  return { w, d, spots };
}

function Tree() {
  return (
    <>
      <rect x="-4" y="-26" width="8" height="28" rx="3" className="fill-tree-trunk" />
      <circle cx="-15" cy="-40" r="21" className="fill-tree" />
      <circle cx="16" cy="-42" r="20" className="fill-tree" />
      <circle cy="-60" r="25" className="fill-tree-top" />
    </>
  );
}

function House() {
  return (
    <>
      <path d="M-42 0V-46L0-74 42-46V0Z" className="fill-street-near" />
      <path d="M-52-43 0-78 52-43" className="stroke-gold-500" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-31-34h14v14h-14zM17-34h14v14H17z" className="fill-street-light" />
      <path d="M-9 0v-18a9 9 0 0 1 18 0V0Z" className="fill-gold-500" />
    </>
  );
}

export function WindingRoad() {
  const svg = useRef<SVGSVGElement>(null);
  const [road, setRoad] = useState<Drawn | null>(null);
  useEffect(() => {
    const page = svg.current?.parentElement;
    if (!page) return;
    const seen = new ResizeObserver(() => setRoad(draw(page)));
    seen.observe(page);
    return () => seen.disconnect();
  }, []);
  return (
    <svg ref={svg} aria-hidden="true" fill="none" className="pointer-events-none absolute inset-0 -z-10 h-full w-full [mask-image:linear-gradient(transparent,black_10rem)]">
      {road && (
        <>
          <path d={road.d} strokeWidth={road.w + (road.w > 24 ? 7 : 4)} className="stroke-lane-edge" />
          <path d={road.d} strokeWidth={road.w} className="stroke-lane" />
          <path d={road.d} strokeWidth={road.w > 24 ? 2.5 : 1.5} strokeDasharray={road.w > 24 ? "18 22" : "9 11"} strokeLinecap="round" className="stroke-lane-dash" />
          {road.spots.map((s) => (
            <g key={`${s.x} ${s.y}`} transform={`translate(${s.x} ${s.y}) scale(${s.size})`} opacity=".6">
              {s.house ? <House /> : <Tree />}
            </g>
          ))}
        </>
      )}
    </svg>
  );
}
