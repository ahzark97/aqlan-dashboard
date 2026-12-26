import type { ReactNode } from "react";
import type { T } from "@/lib/i18n-shared";
import { WaBubble } from "@/components/wa-chat";

// The picture under each of the four steps: a small 3D scene
// (scripts/3d/steps.py) and, below it, one card as the app shows it. All
// are built the same way so they line up. Phones show just the scene, small,
// beside the text. Sample people and amounts only.

const SCENES = ["step-setup", "step-tenant", "step-send", "step-run"];

export function StepPicture({ t, step }: { t: T; step: number }) {
  const cards: [ReactNode, string, string, string][] = [
    [<span key="b" className="text-xs">VIP</span>, t("Kamar VIP-A", "Room VIP-A"), t("Kamar mandi dalam", "Own bathroom"), t("Harga khusus", "Own price")],
    ["A", t("Ayu · kamar 2-4", "Ayu · room 2-4"), t("Masuk 17 Des", "Moved in 17 Dec"), "KTP ✓"],
    [<span key="b" className="flex flex-col items-center leading-none"><span className="text-[11px]">{t("tgl", "day")}</span>17</span>, t("Sewa Januari", "January rent"), t("Ayu · kamar 2-4", "Ayu · room 2-4"), t("Lunas ✓", "Paid ✓")],
    ["Rp", t("Rp8,75 jt", "Rp8.75M"), t("Untung bersih bulan Desember", "Net profit in December"), t("Untung", "Profit")],
  ];
  const [badge, title, line, tag] = cards[step];
  return (
    <div aria-hidden="true" className="step-stage flex items-center overflow-hidden rounded-2xl p-1.5 text-left ring-1 ring-stone-200 sm:mt-auto sm:block sm:p-3 lg:p-2">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/landing/3d/${SCENES[step]}.webp`} alt="" width={600} height={370} loading="lazy" decoding="async" draggable={false} className="mx-auto block h-auto w-full max-w-80" />
        {step === 2 && (
          <div className="hidden sm:block">
            <WaBubble time="07.02" className="absolute! right-1 top-0 w-[56%]! max-w-none! text-xs! leading-snug!">
              {t("Halo Kak Ayu, sewa kamar 2-4 jatuh tempo 17 Jan 🙏", "Hi Ayu, room 2-4 rent is due 17 Jan 🙏")}
            </WaBubble>
          </div>
        )}
      </div>
      <div className="relative mt-2 hidden items-center gap-2.5 sm:flex rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-stone-200">
        <span className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold " + (step === 0 ? "bg-gold-500 text-on-gold" : "bg-brand text-cream")}>{badge}</span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-sm font-bold text-stone-900">{title}</span>
          {/* four in a row leaves no room for the second line */}
          <span className="mt-0.5 block text-xs text-stone-600 lg:hidden">{line}</span>
        </span>
        <span className={"shrink-0 rounded-full px-2 py-1 text-[11px] font-bold " + (step === 0 ? "bg-gold-100 text-gold-700" : "bg-cat-online text-cat-online-ink")}>{tag}</span>
      </div>
    </div>
  );
}
