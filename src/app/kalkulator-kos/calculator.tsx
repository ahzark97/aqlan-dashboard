"use client";

import { useId, useState } from "react";
import { useT } from "@/components/lang-provider";
import { inputClass } from "@/components/form-fields";
import { TakeAlong } from "@/components/take-along";
import { keepDraft } from "@/lib/start-draft";
import { kosProfit } from "@/lib/kos-profit";

const rp = (n: number) => (n < 0 ? "−" : "") + "Rp" + Math.abs(Math.round(n)).toLocaleString("id-ID");

// Everything stays in the browser: nothing typed here is sent anywhere.
export type Start = { rooms: number; rent: number; full: number };
// join: where a visitor can go on with these numbers; left out inside the app.
export function Calculator({ start, join }: { start?: Start; join?: string }) {
  const t = useT();
  const [v, setV] = useState({ rooms: 10, rent: 1_500_000, full: 90, power: 1_200_000, net: 400_000, pay: 1_500_000, other: 800_000, capital: 0, ...start });
  const set = (k: keyof typeof v) => (n: number) => {
    const next = { ...v, [k]: n };
    setV(next);
    if (join) keepDraft({ rooms: next.rooms, rent: next.rent });
  };
  const r = kosProfit({ rooms: v.rooms, rent: v.rent, full: v.full, costs: v.power + v.net + v.pay + v.other, capital: v.capital });
  const big = "font-display text-3xl font-bold tabular-nums sm:text-4xl";
  return (
    <div className="space-y-4">
    <div className="grid gap-5 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200 sm:p-6 lg:grid-cols-[1.15fr_1fr]">
      <div className="grid content-start gap-3 sm:grid-cols-2">
        <Num label={t("Jumlah kamar", "Number of rooms")} value={v.rooms} max={500} onChange={set("rooms")} />
        <Num label={t("Sewa per kamar per bulan", "Rent per room per month")} value={v.rent} max={100_000_000} onChange={set("rent")} money />
        <label className="block text-sm font-medium text-stone-800 sm:col-span-2">
          <span className="flex justify-between">{t("Kamar terisi", "Rooms occupied")} <b className="tabular-nums">{v.full}%</b></span>
          <input type="range" min={0} max={100} step={5} value={v.full} onChange={(e) => set("full")(Number(e.target.value))} className="mt-1 h-11 w-full accent-emerald-700" />
        </label>
        <Num label={t("Listrik dan air", "Power and water")} value={v.power} max={1e9} onChange={set("power")} money />
        <Num label="Internet" value={v.net} max={1e9} onChange={set("net")} money />
        <Num label={t("Gaji penjaga", "Caretaker's pay")} value={v.pay} max={1e9} onChange={set("pay")} money />
        <Num label={t("Perawatan dan lainnya", "Upkeep and other")} value={v.other} max={1e9} onChange={set("other")} money />
        <div className="sm:col-span-2"><Num label={t("Modal membangun atau membeli (opsional)", "What you paid to build or buy (optional)")} value={v.capital} max={1e12} onChange={set("capital")} money /></div>
      </div>
      <div aria-live="polite" className="flex flex-col gap-4 rounded-2xl bg-brand p-5 text-cream">
        <div>
          <p className="text-sm opacity-85">{t("Untung bersih per bulan", "Net profit per month")}</p>
          <p className={big}>{rp(r.profit)}</p>
          <p className="text-sm opacity-85">{t(`${rp(r.profit * 12)} per tahun`, `${rp(r.profit * 12)} a year`)}</p>
        </div>
        <dl className="space-y-2 border-t border-cream/25 pt-4 text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&_dd]:text-right [&_dd]:font-semibold [&_dd]:tabular-nums">
          <div><dt>{t("Sewa masuk", "Rent received")}</dt><dd>{rp(r.income)}</dd></div>
          <div><dt>{t("Biaya", "Costs")}</dt><dd>{rp(r.costs)}</dd></div>
          <div><dt>{t("Balik biaya kalau terisi", "Costs are covered with")}</dt><dd>{r.breakEven === null ? "–" : r.breakEven > v.rooms ? t("lebih dari semua kamar", "more than all rooms") : t(`${r.breakEven} kamar`, `${r.breakEven} rooms`)}</dd></div>
          <div><dt>{t("Satu kamar kosong", "One empty room")}</dt><dd>{t(`${rp(r.emptyDay)} per hari`, `${rp(r.emptyDay)} a day`)}</dd></div>
          {v.capital > 0 && <div><dt>{t("Balik modal", "Money back in")}</dt><dd>{r.payback === null ? t("belum bisa, masih rugi", "never at this rate") : t(`${r.payback.toLocaleString("id-ID", { maximumFractionDigits: 1 })} tahun`, `${r.payback.toLocaleString("en", { maximumFractionDigits: 1 })} years`)}</dd></div>}
        </dl>
      </div>
    </div>
    {join && (
      <TakeAlong href={join} action={t("Lanjut dengan angka ini", "Go on with these numbers")}>
        {t(`Di Kozin, ${v.rooms} kamar dan sewa ${rp(v.rent)} ini langsung terisi. Setelah itu tagihan ${v.rooms} kamar disiapkan sendiri tiap bulan, dan untungnya dihitung dari uang yang benar-benar masuk (paket Pro).`, `In Kozin these ${v.rooms} rooms at ${rp(v.rent)} are filled in for you. Bills for ${v.rooms} rooms are then made every month, and the profit comes from what was really paid (Pro plan).`)}
      </TakeAlong>
    )}
    </div>
  );
}

function Num({ label, value, max, money, onChange }: { label: string; value: number; max: number; money?: boolean; onChange: (n: number) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-stone-800">{label}</label>
      <div className="relative mt-1.5">
        {money && <span aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500">Rp</span>}
        <input id={id} inputMode="numeric" autoComplete="off" value={value ? value.toLocaleString("id-ID") : ""} placeholder="0" onChange={(e) => onChange(Math.min(max, Number(e.target.value.replace(/\D/g, ""))))} className={inputClass + " tabular-nums " + (money ? "pl-10" : "")} />
      </div>
    </div>
  );
}
