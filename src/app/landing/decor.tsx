import type { ReactNode } from "react";
import { KeyRound, ReceiptText } from "lucide-react";
import type { T } from "@/lib/i18n-shared";

// Small touches between and behind the sections, all drawn from the logo's
// house, so they read as one set. None of them carries information.

// A thin line that rises into a gold roof. lit: how many of the four windows
// are on; one more for every section further down.
export function RoofDivider({ lit }: { lit: number }) {
  const line = "h-px flex-1 from-transparent to-stone-300";
  return (
    <div aria-hidden="true" className="mx-auto flex max-w-3xl items-end px-4">
      <span className={"bg-linear-to-r " + line} />
      <svg viewBox="0 0 96 44" className="-mx-px h-11 w-24 shrink-0" fill="none">
        <path d="M0 43.5h16V26M96 43.5H80V26" className="stroke-stone-300" />
        <path d="M8 29 48 5l40 24" className="stroke-gold-500" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        {[24, 37, 50, 63].map((x, i) => (
          <rect key={x} x={x} y="28" width="9" height="9" rx="2" className={i < lit ? "fill-street-light" : "fill-stone-300"} />
        ))}
      </svg>
      <span className={"bg-linear-to-l " + line} />
    </div>
  );
}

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
  const card = "moves bob absolute flex w-40 items-center gap-2.5 rounded-xl bg-white p-3 text-sm font-semibold text-stone-800 shadow-lg ring-1 ring-stone-200";
  const icon = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg [&>svg]:h-5 [&>svg]:w-5";
  const notes: [string, number, string, ReactNode, string][] = [
    ["left-0 top-[24%]", 0, "bg-cat-online text-cat-online-ink", <ReceiptText key="r" />, t("Kamar 1-1 lunas", "Room 1-1 paid")],
    ["left-3 top-[62%]", 2.5, "bg-cat-power text-cat-power-ink", <span key="d" className="font-display font-bold">17</span>, t("Jatuh tempo Ayu", "Ayu's due date")],
    ["right-0 top-[34%]", 1.2, "bg-cat-pay text-cat-pay-ink", <KeyRound key="k" />, t("Kunci diserahkan", "Keys handed over")],
    ["right-3 top-[70%]", 3.6, "bg-cat-water text-cat-water-ink", <span key="c" className="font-display text-xs font-bold">3-3</span>, t("Siap disewakan", "Ready to rent")],
  ];
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden xl:block">
      {notes.map(([place, delay, tone, pic, text]) => (
        <div key={text} className={card + " " + place} style={{ animationDelay: `-${delay}s` }}>
          <span className={icon + " " + tone}>{pic}</span>
          <span className="leading-tight">{text}</span>
        </div>
      ))}
    </div>
  );
}
