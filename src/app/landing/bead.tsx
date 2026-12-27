"use client";

import { useEffect, useRef } from "react";

// A bead of glass on the main buttons: it glides along with the mouse and
// magnifies the words under it (.bead in globals.css). One bead for the whole
// page, lying over it, so the buttons themselves stay plain links. Only for a
// mouse, and not for people who asked for less motion.
const BIG = 1.42;

export function GlassBead() {
  const bead = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bead.current!, inner = el.firstElementChild as HTMLElement;
    if (!matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let on: HTMLElement | null = null, frame = 0, x = 0, y = 0, toX = 0, toY = 0;
    const draw = () => {
      if (!on) return void (frame = 0);
      const r = on.getBoundingClientRect(), half = el.offsetWidth / 2;
      x += (toX - x) * 0.24;
      y += (toY - y) * 0.24;
      const px = Math.min(r.right - 14, Math.max(r.left + 14, x)), py = r.top + r.height / 2 + (y - r.top - r.height / 2) * 0.3;
      el.style.transform = `translate(${px - half}px, ${py - half}px)`;
      // the copy of the button inside the bead, enlarged around the same point
      inner.style.transform = `translate(${half - (px - r.left) * BIG}px, ${half - (py - r.top) * BIG}px) scale(${BIG})`;
      frame = requestAnimationFrame(draw);
    };
    const leave = () => {
      on = null;
      el.removeAttribute("data-on");
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = (e.target as Element).closest<HTMLElement>("a.key, button.key-gold");
      if (!b || b.closest(".in-app") || b.matches(":disabled")) return on ? leave() : undefined;
      toX = e.clientX;
      toY = e.clientY;
      if (b === on) return;
      const look = getComputedStyle(b), r = b.getBoundingClientRect();
      inner.innerHTML = b.innerHTML;
      Object.assign(inner.style, { width: `${r.width}px`, height: `${r.height}px`, color: look.color, background: look.backgroundColor, font: look.font, letterSpacing: look.letterSpacing });
      if (!on) { x = toX; y = toY; }
      on = b;
      el.dataset.on = "";
      frame ||= requestAnimationFrame(draw);
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    window.addEventListener("scroll", leave, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("scroll", leave);
    };
  }, []);
  return <div ref={bead} aria-hidden="true" className="bead"><div /></div>;
}
