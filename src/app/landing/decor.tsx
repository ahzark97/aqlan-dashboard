import type { T } from "@/lib/i18n-shared";
import { Pic } from "@/components/pic";

// Small touches between and behind the sections, all drawn from the logo's
// house, so they read as one set. None of them carries information.

// Soft light behind the thing to look at. Fades to nothing at its own edges.
export function Glow({ warm }: { warm?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={
        "pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[125%] w-full max-w-7xl -translate-x-1/2 -translate-y-1/2 " +
        (warm
          ? "bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-gold-500)_16%,transparent),transparent)]"
          : "bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-emerald-500)_24%,transparent),transparent)]")
      }
    />
  );
}

// Little cards floating beside the demo, only where there is room for them.
export function FloatingNotes({ t }: { t: T }) {
  const card = "slab moves bob absolute flex w-[10.75rem] items-center gap-2.5 rounded-xl bg-white p-3 text-sm font-semibold text-stone-800";
  const notes: [string, number, string, string, string][] = [
    ["left-0 top-[24%]", 0, "bg-emerald-100", "receipt", t("Kamar 1-1 lunas", "Room 1-1 paid")],
    ["left-3 top-[62%]", 2.5, "bg-gold-100", "calendar", t("Jatuh tempo Ayu", "Ayu's due date")],
    ["right-0 top-[34%]", 1.2, "bg-emerald-100", "key", t("Kunci diserahkan", "Keys handed over")],
    ["right-3 top-[70%]", 3.6, "bg-gold-100", "door", t("3-3 siap disewakan", "3-3 ready to rent")],
  ];
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden xl:block">
      {notes.map(([place, delay, tone, pic, text]) => (
        <div key={text} className={card + " " + place} style={{ animationDelay: `-${delay}s` }}>
          <Pic name={pic} className={"h-11 w-11 shrink-0 rounded-lg p-0.5 " + tone} />
          <span className="leading-tight">{text}</span>
        </div>
      ))}
    </div>
  );
}

// Little sparks around the house. left %, top % of the house, size, delay.
const SPARKS = [[1, 9, 14, 0], [19, 2, 10, 1.6], [33, -3, 16, 2.7], [73, 1, 12, 0.8], [90, 5, 16, 3.3], [98, 19, 10, 2.1], [-2, 27, 10, 3.6], [101, 36, 13, 1.2], [3, 44, 12, 2.4]];
export function Sparks() {
  return (
    <div aria-hidden="true" className="fade-away pointer-events-none absolute inset-x-0 top-0 aspect-square">
      {SPARKS.map(([x, y, size, delay]) => (
        <svg key={x} viewBox="0 0 20 20" className="moves sparkle absolute text-gold-500" style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationDelay: `-${delay}s` }}>
          <path d="M10 0c.9 6 3.6 9.1 10 10-6.4.9-9.1 4-10 10-.9-6-3.6-9.1-10-10 6.4-.9 9.1-4 10-10Z" fill="currentColor" />
        </svg>
      ))}
    </div>
  );
}

// Light from a kos's windows sliding slowly over the wall behind a section.
// The section needs "relative isolate".
export function WindowLight() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden [mask-image:linear-gradient(transparent,black_18%,black_78%,transparent)]">
      {[[6, 0], [38, 15], [64, 30]].map(([top, late]) => (
        <span key={top} className="moves window-light" style={{ top: `${top}%`, animationDelay: `-${late}s` }}><i /></span>
      ))}
    </div>
  );
}
