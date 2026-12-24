"use client";

import { useEffect, useRef } from "react";
import { MotionToggle, useRestOffscreen } from "@/components/motion";

// A night street of kos houses, drawn from the Kozin logo (cream house, gold
// roof line, gold door), sliding slowly by in two layers. On a computer the
// layers also follow the mouse a little. Pure SVG and CSS: no picture to load.
// Pausing, resting off screen and "less motion" are handled in motion.tsx.

const TILE = 1200;
// x, width, storeys
const FAR: [number, number, number][] = [[20, 90, 3], [150, 120, 2], [310, 80, 4], [430, 130, 2], [600, 90, 3], [730, 110, 2], [880, 80, 4], [1000, 140, 2]];
const NEAR: [number, number, number][] = [[40, 130, 1], [250, 170, 2], [520, 120, 1], [720, 180, 2], [1000, 130, 1]];
const STARS = [[6, 14], [13, 38], [21, 9], [29, 27], [38, 12], [46, 33], [55, 8], [63, 24], [71, 13], [79, 36], [88, 10], [95, 28]];

function Row({ houses, floor, near }: { houses: [number, number, number][]; floor: number; near?: boolean }) {
  return (
    <svg viewBox={`0 0 ${TILE} 200`} width={TILE} height={200} className="block shrink-0">
      {houses.map(([x, w, storeys], i) => {
        const h = storeys * floor + 14;
        const top = 200 - h;
        const cols = Math.floor(w / 34);
        return (
          <g key={x}>
            <path d={`M${x} 200V${top}L${x + w / 2} ${top - w * 0.28}L${x + w} ${top}V200Z`} className={near ? "fill-street-near" : "fill-street-far"} />
            <path d={`M${x - 9} ${top + 3}L${x + w / 2} ${top - w * 0.28 - 4}L${x + w + 9} ${top + 3}`} fill="none" strokeWidth={near ? 6 : 4} strokeLinecap="round" strokeLinejoin="round" className={near ? "stroke-gold-500" : "stroke-street-near"} />
            {Array.from({ length: storeys * cols }, (_, n) => {
              const row = Math.floor(n / cols), col = n % cols;
              if (row === storeys - 1 && col === Math.floor(cols / 2)) return null; // the door goes here
              const lit = (n * 7 + i * 3) % 5 < 3;
              return (
                <rect key={n} x={x + (w - cols * 34) / 2 + col * 34 + 9} y={top + row * floor + 12} width="16" height="16" rx="3"
                  className={lit ? "fill-street-light " + (n % 4 === 1 ? "moves twinkle" : "") : "fill-chrome"} style={lit ? { animationDelay: `-${(n * 1.7 + i) % 5}s` } : undefined} />
              );
            })}
            {near && <path d={`M${x + (w - cols * 34) / 2 + Math.floor(cols / 2) * 34 + 7} 200v-20a10 10 0 0 1 20 0v20Z`} className="fill-gold-500" />}
          </g>
        );
      })}
    </svg>
  );
}

export function MovingStreet() {
  const box = useRef<HTMLDivElement>(null);
  useRestOffscreen(box);

  useEffect(() => {
    const el = box.current;
    const section = el?.closest("section");
    if (!el || !section) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse") el.style.setProperty("--mx", String(0.5 - e.clientX / window.innerWidth));
    };
    section.addEventListener("pointermove", move, { passive: true });
    return () => section.removeEventListener("pointermove", move);
  }, []);

  return (
    <>
      <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {STARS.map(([x, y], i) => (
          <span key={x} className="moves twinkle absolute h-1 w-1 rounded-full bg-gold-300" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `-${(i * 1.3) % 5}s` }} />
        ))}
        <div className="street-shift absolute bottom-3 left-0" style={{ "--far": "40px" } as React.CSSProperties}>
          <div className="moves street flex w-max" style={{ animationDuration: "120s" }}>
            {[0, 1, 2, 3].map((n) => <Row key={n} houses={FAR} floor={34} />)}
          </div>
        </div>
        <div className="street-shift absolute bottom-3 left-0" style={{ "--far": "90px" } as React.CSSProperties}>
          <div className="moves street flex w-max" style={{ animationDuration: "70s" }}>
            {[0, 1, 2, 3].map((n) => <Row key={n} houses={NEAR} floor={38} near />)}
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-3 bg-chrome-deep" />
      </div>
      <MotionToggle />
    </>
  );
}
