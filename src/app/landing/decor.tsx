import type { T } from "@/lib/i18n-shared";
import { Pic } from "./pic";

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
    ["left-0 top-[24%]", 0, "bg-cat-online text-cat-online-ink", "receipt", t("Kamar 1-1 lunas", "Room 1-1 paid")],
    ["left-3 top-[62%]", 2.5, "bg-cat-power text-cat-power-ink", "calendar", t("Jatuh tempo Ayu", "Ayu's due date")],
    ["right-0 top-[34%]", 1.2, "bg-cat-pay text-cat-pay-ink", "key", t("Kunci diserahkan", "Keys handed over")],
    ["right-3 top-[70%]", 3.6, "bg-cat-water text-cat-water-ink", "door", t("3-3 siap disewakan", "3-3 ready to rent")],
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
