"use client";

import { useEffect, useRef } from "react";
import { MotionToggle, useRestOffscreen } from "@/components/motion";
import { Thing, type ThingKind } from "@/components/street-things";

// A night street of kos houses, drawn from the Kozin logo (cream house, gold
// roof line, gold door), sliding slowly by: a busy kampung with trees, lamps,
// a scooter and laundry between the houses and a second row behind. On the
// landing page it stands on the footer, on Akun it fills the bottom of the
// page. On a computer the street also follows the mouse a little. Pure SVG
// and CSS: no picture to load.
// Pausing, resting off screen and "less motion" are handled in motion.tsx.

const TILE = 1200;
// x, width, storeys
type House = [number, number, number];
const FRONT: House[] = [[40, 130, 1], [250, 170, 2], [520, 120, 1], [720, 180, 2], [1000, 130, 1]];
const BEHIND: House[] = [[20, 90, 3], [150, 120, 2], [310, 80, 4], [430, 130, 2], [600, 90, 3], [730, 110, 2], [880, 80, 4], [1000, 140, 2]];
// what stands between the houses: x, size
const THINGS: [ThingKind, number, number][] = [["lamp", 6, 1], ["tree", 210, 1.2], ["scooter", 470, 1.05], ["lamp", 668, 1.05], ["laundry", 950, 0.95], ["tree", 1166, 0.95]];

// Small details for Akun, where there is little else to look at: x, height
// above the ground, size. The first group stands behind the houses, on the roofs.
const ROOFS: [ThingKind, number, number, number][] = [["antenna", 78, 74, 0.9], ["tank", 372, 104, 0.8], ["antenna", 612, 58, 0.8], ["tank", 760, 104, 0.85], ["antenna", 1090, 70, 0.9]];
const DETAILS: [ThingKind, number, number, number][] = [["pot", 126, 0, 0.7], ["cat", 186, 0, 0.75], ["pot", 262, 0, 0.6], ["gallon", 408, 0, 0.7], ["mailbox", 508, 0, 0.6], ["pot", 632, 0, 0.7], ["ac", 878, 52, 0.75], ["gallon", 912, 0, 0.65], ["pot", 990, 0, 0.75], ["cat", 1064, 74, 0.7], ["sign", 1146, 0, 0.55]];

const FLOOR = 38;

function Row({ houses, things = [], behind, busy }: { houses: House[]; things?: typeof THINGS; behind?: boolean; busy?: boolean }) {
  return (
    <svg viewBox={`0 0 ${TILE} 200`} width={TILE} height={200} className="block shrink-0">
      {busy && ROOFS.map(([kind, x, up, size]) => <Thing key={x} kind={kind} x={x} y={200 - up} size={size} />)}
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
      {things.map(([kind, x, size]) => <Thing key={x} kind={kind} x={x} y={200} size={size} />)}
      {busy && DETAILS.map(([kind, x, up, size]) => <Thing key={x} kind={kind} x={x} y={200 - up} size={size} />)}
    </svg>
  );
}

// `still`: the houses stay where they are, with more small details (Akun; the
// owner asked for no moving houses there, 27 Dec 2026).
export function MovingStreet({ still = false }: { still?: boolean }) {
  const drift = still ? "flex w-max" : "moves street-drift flex w-max";
  const box = useRef<HTMLDivElement>(null);
  useRestOffscreen(box);

  useEffect(() => {
    const el = box.current;
    const section = el?.parentElement;
    if (!el || !section || still) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse") el.style.setProperty("--mx", String(0.5 - e.clientX / window.innerWidth));
    };
    section.addEventListener("pointermove", move, { passive: true });
    return () => section.removeEventListener("pointermove", move);
  }, [still]);

  return (
    // The height is a little more than the drawing (200) at its two sizes
    // below, so the tallest roofs are never cut off.
    <div className="relative h-40 sm:h-64">
      <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* smaller houses on a phone, so the street stays in the background */}
        <div className="absolute inset-x-0 bottom-0 origin-bottom-left scale-75 sm:scale-125">
        <div className="street-shift absolute bottom-0 left-0" style={{ "--far": "30px" } as React.CSSProperties}>
          <div className={drift} style={{ animationDuration: "150s" }}>
            {[0, 1, 2, 3].map((n) => <Row key={n} houses={BEHIND} behind />)}
          </div>
        </div>
        <div className="street-shift absolute bottom-0 left-0" style={{ "--far": "60px" } as React.CSSProperties}>
          <div className={drift} style={{ animationDuration: "90s" }}>
            {[0, 1, 2, 3].map((n) => <Row key={n} houses={FRONT} things={THINGS} busy={still} />)}
          </div>
        </div>
        </div>
      </div>
      <MotionToggle />
    </div>
  );
}
