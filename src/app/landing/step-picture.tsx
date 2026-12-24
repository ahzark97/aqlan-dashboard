import type { ReactNode } from "react";
import type { T } from "@/lib/i18n-shared";
import { WaBubble } from "@/components/wa-chat";

// The picture under each of the three steps: a small 3D scene
// (scripts/3d/steps.py) and, below it, one card as the app shows it. All three
// are built the same way so they line up. Sample people and amounts only.

const SCENES = ["step-setup", "step-tenant", "step-send"];

export function StepPicture({ t, step }: { t: T; step: number }) {
  const cards: [ReactNode, string, string, string][] = [
    [<span key="b" className="text-xs">VIP</span>, t("Kamar VIP-A", "Room VIP-A"), t("Kamar mandi dalam", "Own bathroom"), t("Harga khusus", "Own price")],
    ["R", t("Rina · kamar 1-2", "Rina · room 1-2"), t("Masuk 17 Des", "Moved in 17 Dec"), "KTP ✓"],
    [<span key="b" className="flex flex-col items-center leading-none"><span className="text-[11px]">{t("tgl", "day")}</span>17</span>, t("Sewa Januari", "January rent"), t("Rina · kamar 1-2", "Rina · room 1-2"), t("Lunas ✓", "Paid ✓")],
  ];
  const [badge, title, line, tag] = cards[step];
  return (
    <div aria-hidden="true" className="step-stage mt-auto overflow-hidden rounded-2xl p-3 text-left ring-1 ring-stone-200">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/landing/3d/${SCENES[step]}.webp`} alt="" width={600} height={370} loading="lazy" decoding="async" draggable={false} className="mx-auto block h-auto w-full max-w-80" />
        {step === 2 && (
          <WaBubble time="07.02" className="absolute! right-1 top-0 w-[56%]! max-w-none! text-xs! leading-snug!">
            {t("Halo Kak Rina, sewa kamar 1-2 jatuh tempo 17 Jan 🙏", "Hi Rina, room 1-2 rent is due 17 Jan 🙏")}
          </WaBubble>
        )}
      </div>
      <div className="relative mt-2 flex items-center gap-2.5 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-stone-200">
        <span className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold " + (step === 0 ? "bg-gold-500 text-on-gold" : "bg-brand text-cream")}>{badge}</span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-sm font-bold text-stone-900">{title}</span>
          <span className="mt-0.5 block text-xs text-stone-600">{line}</span>
        </span>
        <span className={"shrink-0 rounded-full px-2 py-1 text-[11px] font-bold " + (step === 0 ? "bg-gold-100 text-gold-700" : "bg-cat-online text-cat-online-ink")}>{tag}</span>
      </div>
    </div>
  );
}
