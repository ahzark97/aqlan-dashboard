"use client";

import { useEffect, useRef, useState } from "react";
import { Fireflies, type Fly } from "@/components/fireflies";

// What moves on the wall behind the page, and only here:
//   beside the sample app    fireflies by night, motes in the sun by day
//   beside the prices' title light through a kos window, almost still, where the
//   and under the questions  wall is empty; never over words, nor over the road
//   above the street         fireflies again, where the page ends
// Everywhere else only the road. Put WallLight directly inside the element
// holding the sections, like the road.

// On a phone only the flies near the edges show, the rest is covered.
const BESIDE: Fly[] = [[5, 16, 4, 17, 1], [13, 30, 3, 21, 2], [8, 47, 5, 19, 3], [16, 63, 3, 23, 1], [4, 78, 4, 18, 2], [94, 12, 3, 20, 3], [86, 26, 5, 18, 1], [95, 41, 4, 22, 2], [88, 58, 3, 19, 3], [96, 72, 5, 21, 1], [85, 88, 4, 17, 2]];
const ABOVE: Fly[] = [[8, 30, 4, 19, 2], [22, 62, 3, 17, 1], [34, 24, 3, 22, 3], [64, 56, 4, 20, 2], [77, 28, 5, 18, 1], [91, 58, 3, 21, 3]];

// Computers only: a phone has no empty wall, and doesn't load the picture.
function Window({ top, at }: { top: number; at: string }) {
  return <span className={"moves window-light max-lg:hidden " + at} style={{ top }} />;
}

type Wall = Record<"demo" | "prices" | "faq" | "maker", { top: number; height: number }> & { height: number };

export function WallLight() {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<Wall | null>(null);
  useEffect(() => {
    const page = box.current!.parentElement!;
    const place = () => {
      if (!page.offsetWidth) return;
      const zero = page.getBoundingClientRect().top;
      const [demo, prices, faq, maker] = ["#lihat", "#harga", "#faq", "#tentang"].map((id) => {
        const r = page.querySelector(id)!.getBoundingClientRect();
        return { top: Math.round(r.top - zero), height: Math.round(r.height) };
      });
      setAt({ demo, prices, faq, maker, height: page.offsetHeight });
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
      <Window top={at.prices.top - 14} at="right-[max(-3.5rem,calc(50%-43rem))] w-80" />
      {at.faq.height > 470 && <Window top={at.maker.top - 244} at="left-[calc(50%-35rem)] w-[21rem]" />}
      <Fireflies list={ABOVE} style={{ top: end - 40, height: Math.max(0, at.height - end - 60) }} />
    </div>
  );
}
