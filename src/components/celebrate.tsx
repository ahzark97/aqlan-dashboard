"use client";

import { useEffect, useRef } from "react";

// A short confetti burst (under a second), for "all paid" moments. Nothing
// when the phone asks for reduced motion. onceKey: show at most once per day.
const COLORS = ["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)", "var(--color-chart-4)", "var(--color-gold-500)"];

export function Celebrate({ onceKey }: { onceKey?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (onceKey) {
      const k = `kozin-celebrate-${onceKey}-${new Date().toDateString()}`;
      if (localStorage.getItem(k)) return;
      localStorage.setItem(k, "1");
    }
    const bits: HTMLSpanElement[] = [];
    for (let i = 0; i < 28; i++) {
      const s = document.createElement("span");
      const size = 6 + Math.random() * 5;
      Object.assign(s.style, {
        position: "absolute", left: "50%", top: "40%", width: `${size}px`, height: `${size * 0.6}px`,
        background: COLORS[i % COLORS.length], borderRadius: "2px",
      });
      el.appendChild(s);
      bits.push(s);
      const angle = Math.random() * Math.PI * 2;
      const dist = 90 + Math.random() * 140;
      s.animate(
        [
          { transform: "translate(-50%, -50%) rotate(0deg)", opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist + 60}px)) rotate(${Math.random() * 540}deg)`, opacity: 0 },
        ],
        { duration: 700 + Math.random() * 200, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" },
      );
    }
    const id = setTimeout(() => bits.forEach((b) => b.remove()), 1000);
    return () => clearTimeout(id);
  }, [onceKey]);
  return <div ref={box} aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden" />;
}
