"use client";

import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { Pause, Play } from "lucide-react";
import { useT } from "@/components/lang-provider";

// Shared by everything on the landing page that moves by itself (class
// "moves" in globals.css): it rests while its section is off screen, and one
// tap on any pause button stops all of it.

const root = () => document.documentElement;
const watch = (changed: () => void) => {
  const seen = new MutationObserver(changed);
  seen.observe(root(), { attributeFilter: ["data-still"] });
  return () => seen.disconnect();
};

export function useRestOffscreen(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const section = ref.current?.parentElement;
    if (!section) return;
    const seen = new IntersectionObserver(([e]) => section.toggleAttribute("data-off", !e.isIntersecting));
    seen.observe(section);
    return () => seen.disconnect();
  }, [ref]);
}

export function MotionToggle() {
  const t = useT();
  const still = useSyncExternalStore(watch, () => root().hasAttribute("data-still"), () => false);
  const label = still ? t("Jalankan animasi", "Play animation") : t("Jeda animasi", "Pause animation");
  const Icon = still ? Play : Pause;
  return (
    <button
      type="button"
      onClick={() => root().toggleAttribute("data-still", !still)}
      aria-label={label}
      title={label}
      className="absolute bottom-4 right-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-chrome/80 text-cream ring-1 ring-cream/30 hover:bg-chrome motion-reduce:hidden"
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

// left %, top %, size px. None where the headline is: a star between two
// words reads as a comma.
const STARS = [[3, 9, 3], [15, 14, 2], [26, 7, 2], [34, 88, 2], [39, 13, 3], [49, 30, 2], [53, 8, 3], [51, 66, 2], [66, 10, 2], [73, 6, 3], [81, 11, 2], [90, 7, 2], [97, 38, 3], [98, 70, 2]];

// Behind the first screen: warm and teal light drifting slowly, faint stars,
// and a shooting star now and then. Phones get only the teal light, low down:
// there the text fills the screen and the rest gets in its way.
// left %, top %, seconds between two passes, head start in seconds.
type Star = [number, number, number, number];
const SKY: Star[] = [[62, 4, 9, 0], [96, 20, 11, 3], [40, 2, 13, 7], [84, 44, 10, 5], [72, 28, 12, 9]];
const PAGE: Star[] = [
  [98, 2, 9, 0], [30, 6, 11, 3], [88, 10, 10, 6], [58, 14, 12, 9], [101, 18, 9, 4], [24, 22, 11, 1], [70, 26, 10, 8], [97, 30, 12, 2], [34, 34, 9, 5], [92, 38, 11, 9], [46, 42, 10, 7], [100, 46, 12, 1], [22, 50, 9, 7], [80, 54, 11, 3], [62, 58, 10, 10], [96, 62, 12, 5], [38, 66, 9, 0], [90, 70, 11, 8], [28, 74, 10, 6], [74, 78, 12, 2], [102, 82, 9, 4], [42, 86, 11, 9], [86, 90, 10, 1], [56, 94, 12, 5],
];

function Shooting({ stars }: { stars: Star[] }) {
  return stars.map(([x, y, every, start]) => (
    <span key={y} className="moves shooting-star" style={{ left: `${x}%`, top: `${y}%`, animationDuration: `${every}s`, animationDelay: `-${start}s` }} />
  ));
}

// Faint shooting stars down the whole landing page, always behind the cards.
// Each has its own place on the page and scrolls along with it.
export function ShootingStars() {
  const box = useRef<HTMLDivElement>(null);
  // The box is as tall as the page, so each star rests by itself. One that
  // runs far off screen costs a phone more than one you can see.
  useEffect(() => {
    const seen = new IntersectionObserver((list) => list.forEach((e) => e.target.toggleAttribute("data-off", !e.isIntersecting)), { rootMargin: "200px 600px" });
    for (const star of box.current!.children) seen.observe(star);
    return () => seen.disconnect();
  }, []);
  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Shooting stars={PAGE} />
    </div>
  );
}

// toggle={false} when something else on the page brings the pause button.
export function NightSky({ toggle = true }: { toggle?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useRestOffscreen(box);
  return (
    <>
      <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:linear-gradient(black_45%,transparent)]">
        <div className="moves drift-a absolute hidden sm:block -right-48 -top-64 h-[56rem] w-[56rem] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-gold-500)_26%,transparent),transparent)]" />
        <div className="moves drift-b absolute -bottom-96 -left-72 h-[60rem] w-[60rem] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-sky-glow)_45%,transparent),transparent)]" />
        {STARS.map(([x, y, size], i) => (
          <span key={x} className="moves twinkle absolute hidden rounded-full bg-cream/80 sm:block" style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationDelay: `-${(i * 1.7) % 5}s` }} />
        ))}
        <Shooting stars={SKY} />
      </div>
      {toggle && <MotionToggle />}
    </>
  );
}

// A lamp under the mouse: the card it is over is lit where it points (.lit in
// globals.css). Put it directly inside the element that has the class "lit".
export function LampLight() {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const page = mark.current!.parentElement!;
    let frame = 0, last: PointerEvent;
    const shine = () => {
      frame = 0;
      const card = (last.target as Element).closest<HTMLElement>(".slab");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--lx", `${last.clientX - r.left}px`);
      card.style.setProperty("--ly", `${last.clientY - r.top}px`);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      last = e;
      frame ||= requestAnimationFrame(shine);
    };
    page.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      page.removeEventListener("pointermove", move);
    };
  }, []);
  return <span ref={mark} hidden />;
}
