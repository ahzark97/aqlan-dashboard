"use client";

import { useEffect, useRef } from "react";
import { MotionToggle, useRestOffscreen } from "@/components/motion";

// A night street of kos houses, drawn from the Kozin logo (cream house, gold
// roof line, gold door), sliding slowly by: a busy kampung with trees and a
// second row behind. On the landing page it stands on the footer, on Akun it
// fills the bottom of the page. On a computer the street also follows the mouse a little. Pure SVG and CSS:
// no picture to load.
// Pausing, resting off screen and "less motion" are handled in motion.tsx.

const TILE = 1200;
// x, width, storeys
type House = [number, number, number];
const FRONT: House[] = [[40, 130, 1], [250, 170, 2], [520, 120, 1], [720, 180, 2], [1000, 130, 1]];
const BEHIND: House[] = [[20, 90, 3], [150, 120, 2], [310, 80, 4], [430, 130, 2], [600, 90, 3], [730, 110, 2], [880, 80, 4], [1000, 140, 2]];
// x, size
const TREES: [number, number][] = [[14, 0.9], [210, 1.2], [470, 1.05], [676, 1.3], [952, 1.1], [1166, 0.95]];

const FLOOR = 38;

function Row({ houses, trees = [], behind }: { houses: House[]; trees?: [number, number][]; behind?: boolean }) {
  return (
    <svg viewBox={`0 0 ${TILE} 200`} width={TILE} height={200} className="block shrink-0">
      {houses.map(([x, w, storeys], i) => {
        const h = storeys * FLOOR + 14;
        const top = 200 - h;
        const cols = Math.floor(w / 34);
        return (
          <g key={x}>
            <path d={`M${x} 200V${top}L${x + w / 2} ${top - w * 0.28}L${x + w} ${top}V200Z`} className={behind ? "fill-street-far" : "fill-street-near"} />
            <path d={`M${x - 9} ${top + 3}L${x + w / 2} ${top - w * 0.28 - 4}L${x + w + 9} ${top + 3}`} fill="none" strokeWidth={behind ? 4 : 6} strokeLinecap="round" strokeLinejoin="round" className={behind ? "stroke-street-near" : "stroke-gold-500"} />
            {Array.from({ length: storeys * cols }, (_, n) => {
              const row = Math.floor(n / cols), col = n % cols;
              if (row === storeys - 1 && col === Math.floor(cols / 2)) return null; // the door goes here
              const lit = (n * 7 + i * 3) % 5 < 3;
              return (
                <rect key={n} x={x + (w - cols * 34) / 2 + col * 34 + 9} y={top + row * FLOOR + 12} width="16" height="16" rx="3"
                  className={lit ? "fill-street-light " + (n % 4 === 1 ? "moves twinkle" : "") : "fill-street-off"} style={lit ? { animationDelay: `-${(n * 1.7 + i) % 5}s` } : undefined} />
              );
            })}
            {!behind && <path d={`M${x + (w - cols * 34) / 2 + Math.floor(cols / 2) * 34 + 7} 200v-20a10 10 0 0 1 20 0v20Z`} className="fill-gold-500" />}
          </g>
        );
      })}
      {trees.map(([x, size]) => (
        <g key={x} transform={`translate(${x} 200) scale(${size})`}>
          <rect x="-4" y="-28" width="8" height="28" className="fill-tree-trunk" />
          <circle cx="-15" cy="-40" r="21" className="fill-tree" />
          <circle cx="16" cy="-42" r="20" className="fill-tree" />
          <circle cy="-60" r="25" className="fill-tree-top" />
        </g>
      ))}
    </svg>
  );
}

export function MovingStreet() {
  const box = useRef<HTMLDivElement>(null);
  useRestOffscreen(box);

  useEffect(() => {
    const el = box.current;
    const section = el?.parentElement;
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
        {/* smaller houses on a phone, so the street stays in the background */}
        <div className="absolute inset-x-0 bottom-0 origin-bottom-left scale-75 sm:scale-125">
        <div className="street-shift absolute bottom-0 left-0" style={{ "--far": "30px" } as React.CSSProperties}>
          <div className="moves street flex w-max" style={{ animationDuration: "150s" }}>
            {[0, 1, 2, 3].map((n) => <Row key={n} houses={BEHIND} behind />)}
          </div>
        </div>
        <div className="street-shift absolute bottom-0 left-0" style={{ "--far": "60px" } as React.CSSProperties}>
          <div className="moves street flex w-max" style={{ animationDuration: "90s" }}>
            {[0, 1, 2, 3].map((n) => <Row key={n} houses={FRONT} trees={TREES} />)}
          </div>
        </div>
        </div>
      </div>
      <MotionToggle />
    </>
  );
}
