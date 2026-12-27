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

// Behind the first screen and Akun: still warm and teal light, and at night
// faint stars. Phones get only the teal light, low down: there the text fills
// the screen and the rest gets in its way.
// The shooting stars: left %, top %, seconds between two passes, head start in seconds.
type Star = [number, number, number, number];
const SKY: Star[] = [[62, 4, 9, 0], [96, 20, 11, 3], [40, 2, 13, 7], [84, 44, 10, 5], [72, 28, 12, 9]];

// toggle={false} when something else on the page brings the pause button.
// meteors: a shooting star now and then, at night. Only on Akun: behind the
// landing page's words it read as a scratch.
export function NightSky({ toggle = true, meteors }: { toggle?: boolean; meteors?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useRestOffscreen(box);
  return (
    <>
      <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:linear-gradient(black_45%,transparent)]">
        <div className="absolute hidden sm:block -right-48 -top-64 h-[56rem] w-[56rem] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-gold-500)_26%,transparent),transparent)]" />
        <div className="absolute -bottom-96 -left-72 h-[60rem] w-[60rem] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-sky-glow)_45%,transparent),transparent)]" />
        {STARS.map(([x, y, size], i) => (
          <span key={x} className="moves twinkle absolute hidden rounded-full bg-cream/80 sm:block" style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationDelay: `-${(i * 1.7) % 5}s` }} />
        ))}
        {meteors && SKY.map(([x, y, every, start]) => (
          <span key={y} className="moves shooting-star" style={{ left: `${x}%`, top: `${y}%`, animationDuration: `${every}s`, animationDelay: `-${start}s` }} />
        ))}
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
      const card = (last.target as Element).closest<HTMLElement>(".slab, .glass");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--lx", `${last.clientX - r.left}px`);
      card.style.setProperty("--ly", `${last.clientY - r.top}px`);
      // -0.5 to 0.5 from the middle: how far a glass tilts
      card.style.setProperty("--tx", String((last.clientX - r.left) / r.width - 0.5));
      card.style.setProperty("--ty", String((last.clientY - r.top) / r.height - 0.5));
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
