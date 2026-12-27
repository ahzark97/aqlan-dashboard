"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

// What moves on the wall behind the page, and only here:
//   beside the sample app    fireflies by night, motes in the sun by day
//   middle of the prices,    light from a kos's windows, sliding slowly by;
//   middle of the maker      the cards there are glass, so it shows through
//   above the street         fireflies again, where the page ends
// Everywhere else only the road. Put WallLight directly inside the element
// holding the sections, like the road.

// Each firefly: left %, top % of its place, size px, seconds for one round, way
// it wanders. On a phone only those near the edges show, the rest is covered.
type Fly = [number, number, number, number, 1 | 2 | 3];
const BESIDE: Fly[] = [[5, 16, 4, 17, 1], [13, 30, 3, 21, 2], [8, 47, 5, 19, 3], [16, 63, 3, 23, 1], [4, 78, 4, 18, 2], [94, 12, 3, 20, 3], [86, 26, 5, 18, 1], [95, 41, 4, 22, 2], [88, 58, 3, 19, 3], [96, 72, 5, 21, 1], [85, 88, 4, 17, 2]];
const ABOVE: Fly[] = [[8, 30, 4, 19, 2], [22, 62, 3, 17, 1], [34, 24, 3, 22, 3], [64, 56, 4, 20, 2], [77, 28, 5, 18, 1], [91, 58, 3, 21, 3]];

function Fireflies({ list, style }: { list: Fly[]; style: CSSProperties }) {
  return (
    <div className="absolute inset-x-0" style={style}>
      {list.map(([x, y, size, every, way]) => (
        <span key={x} className="moves firefly" style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationName: `wander-${way}`, animationDuration: `${every}s`, animationDelay: `-${(x * 7) % every}s` }}>
          <i className="moves" style={{ animationDuration: `${2.6 + (y % 5) * 0.5}s`, animationDelay: `-${(y * 3) % 5}s` }} />
        </span>
      ))}
    </div>
  );
}

// Two windows in one row, half a round apart: always one in sight, never two close.
function Windows({ of }: { of: { top: number; height: number } }) {
  return (
    <div className="window-wall absolute inset-x-0 overflow-hidden [mask-image:linear-gradient(transparent,black_5rem,black_calc(100%-8rem),transparent)]" style={{ top: of.top + Math.round(of.height / 2) - 230, height: 460 }}>
      {[6, 29].map((ahead) => <span key={ahead} className="moves window-light" style={{ animationDelay: `-${ahead}s` }}><i /></span>)}
    </div>
  );
}

type Wall = Record<"demo" | "prices" | "maker", { top: number; height: number }> & { height: number };

export function WallLight() {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<Wall | null>(null);
  useEffect(() => {
    const page = box.current!.parentElement!;
    const place = () => {
      if (!page.offsetWidth) return;
      const zero = page.getBoundingClientRect().top;
      const [demo, prices, maker] = ["#lihat", "#harga", "#tentang"].map((id) => {
        const r = page.querySelector(id)!.getBoundingClientRect();
        return { top: Math.round(r.top - zero), height: Math.round(r.height) };
      });
      setAt({ demo, prices, maker, height: page.offsetHeight });
    };
    const sized = new ResizeObserver(place);
    sized.observe(page);
    return () => sized.disconnect();
  }, []);
  const shown = !!at;
  // What is off the screen rests.
  useEffect(() => {
    const seen = new IntersectionObserver((list) => list.forEach((e) => e.target.toggleAttribute("data-off", !e.isIntersecting)), { rootMargin: "200px 900px" });
    for (const w of box.current!.querySelectorAll(".moves")) seen.observe(w);
    return () => seen.disconnect();
  }, [shown]);
  if (!at) return <div ref={box} aria-hidden="true" />;
  const end = at.maker.top + at.maker.height;
  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Fireflies list={BESIDE} style={at.demo} />
      <Windows of={at.prices} />
      <Windows of={at.maker} />
      <Fireflies list={ABOVE} style={{ top: end - 40, height: Math.max(0, at.height - end - 60) }} />
    </div>
  );
}
