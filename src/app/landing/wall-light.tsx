"use client";

import { useEffect, useRef, useState } from "react";

// What moves on the wall behind the page. Around the first screen and the demo:
// shadows of palm leaves, swaying. From the middle of the prices, past "Meet the
// maker", down into the sky of the street whose houses hide the end: light from a
// kos's windows, sliding slowly by. In between only the road, on purpose.
// Put WallLight directly inside the element holding the sections, like the road.
const TALL = 352; // the height of .window-light
const APART = 270; // at least this much bare wall between two windows

// A palm leaf: a bent stem with thin leaflets, longest in the middle.
const LEAF = (() => {
  const at = (u: number) => [20 + 330 * u, 40 + 60 * u + 190 * u * u];
  const p = (...n: number[]) => n.map((v) => Math.round(v)).join(" ");
  let d = "";
  for (let i = 1; i <= 26; i++) {
    const u = i / 26, [x, y] = at(u), [x0, y0] = at(u - 0.02);
    const stem = Math.atan2(y - y0, x - x0), long = 40 + 135 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.1));
    for (const side of [-1, 1]) {
      const a = stem + side * (1.12 - 0.62 * u), w = 5.5, half = [x + long * 0.45 * Math.cos(a), y + long * 0.45 * Math.sin(a)];
      const tip = [x + long * Math.cos(a), y + long * Math.sin(a) + long * 0.16], [nx, ny] = [-Math.sin(a) * w, Math.cos(a) * w];
      d += `M${p(x, y)}Q${p(half[0] + nx, half[1] + ny, ...tip)}Q${p(half[0] - nx, half[1] - ny, x, y)}`;
    }
  }
  return d;
})();

// Hangs in from the left edge, or from the right with `flip`. The span sways,
// not the drawing in it: that way a phone moves a finished picture.
export function PalmShade({ className = "", flip, top, delay = 0 }: { className?: string; flip?: boolean; top?: number; delay?: number }) {
  return (
    <span aria-hidden="true" style={{ top, animationDelay: `-${delay}s` }} className={"moves palm-shade " + (flip ? "right-0 origin-[100%_10%] " : "left-0 origin-[0_10%] ") + className}>
      <svg viewBox="0 0 420 420" className={"h-full w-full overflow-visible" + (flip ? " -scale-x-100" : "")}><path d={LEAF} /></svg>
    </span>
  );
}

type Wall = { mid: number; height: number; demo: [number, number]; faq: number; maker: number };

export function WallLight() {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<Wall | null>(null);
  useEffect(() => {
    const page = box.current!.parentElement!;
    const place = () => {
      if (!page.offsetWidth) return;
      const zero = page.getBoundingClientRect().top;
      const top = (el: Element) => Math.round(el.getBoundingClientRect().top - zero);
      const [demo, prices, faq, maker] = ["#lihat", "#harga", "#faq", "#tentang"].map((id) => page.querySelector<HTMLElement>(id)!);
      const mid = top(prices) + Math.round(prices.offsetHeight / 2);
      setAt({ mid, height: page.offsetHeight - mid - 90, demo: [top(demo), demo.offsetHeight], faq: top(faq) - mid, maker: top(maker) - mid });
    };
    const sized = new ResizeObserver(place);
    sized.observe(page);
    return () => sized.disconnect();
  }, []);
  // Spread evenly from the middle of the prices to below the last card. On a
  // phone the cards fill the width, so there the windows go to the headings,
  // where they can be seen. Neighbours are half a round apart: opposite sides.
  const last = at ? at.height - TALL - 40 : 0, step = TALL + APART;
  const rows = Math.max(1, Math.floor(last / step));
  const tops = !at ? [] : at.maker - at.faq >= step ? [at.faq - 180, at.maker - 180, last] : Array.from({ length: rows + 1 }, (_, i) => Math.round(20 + ((last - 20) * i) / rows));
  const shown = !!at;
  // What is off the screen rests.
  useEffect(() => {
    const seen = new IntersectionObserver((list) => list.forEach((e) => e.target.toggleAttribute("data-off", !e.isIntersecting)), { rootMargin: "200px 900px" });
    for (const w of box.current!.querySelectorAll(".moves")) seen.observe(w);
    return () => seen.disconnect();
  }, [shown, tops.length]);
  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      {at && (
        <>
          <div className="palm-wall absolute inset-x-0 overflow-hidden" style={{ top: at.demo[0], height: at.demo[1] }}>
            <PalmShade flip top={10} delay={3} />
            <PalmShade top={Math.round(at.demo[1] * 0.42)} delay={9} />
          </div>
          <div className="window-wall absolute inset-x-0 overflow-hidden [mask-image:linear-gradient(transparent,black_16rem,black_calc(100%-7rem),transparent)]" style={{ top: at.mid, height: at.height }}>
            {tops.map((top, i) => (
              <span key={i} className="moves window-light" style={{ top, animationDelay: `-${(8 + i * 27) % 46}s` }}><i /></span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
