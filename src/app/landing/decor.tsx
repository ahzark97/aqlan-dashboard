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

// Two drooping strings of lanterns under the header. Only on the opening
// screen: further down, the road crosses between the sections.
export function LanternStrings() {
  const sag = 34; // how far a string dips, in px
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[4.75rem] flex">
      {[0, 1].map((half) => (
        <div key={half} className="relative h-12 flex-1">
          <svg viewBox={`0 0 100 ${sag}`} preserveAspectRatio="none" className="absolute inset-x-0 top-0 w-full overflow-visible" style={{ height: sag }} fill="none">
            <path d={`M0 0Q50 ${sag * 2} 100 0`} vectorEffect="non-scaling-stroke" className="stroke-air-ink/35" />
          </svg>
          {[0.1, 0.3, 0.5, 0.7, 0.9].map((x, i) => (
            <span
              key={x}
              className={"moves lantern" + ((i + half) % 2 ? " cool" : "")}
              style={{ left: `${x * 100}%`, top: sag * 4 * x * (1 - x), animationDelay: `-${(i + half * 5) * 0.7}s` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
