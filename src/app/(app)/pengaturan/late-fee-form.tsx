"use client";

import { useActionState, useState } from "react";
import { Timer } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { MoneyInput, inputClass } from "@/components/form-fields";
import { formatDate, rupiah } from "@/lib/format";
import { saveLateFee, type LateFeeState } from "./actions";
import { keepOnError } from "@/lib/submit";

export type LateFeeRule = {
  kind: "none" | "once" | "daily";
  amount: number;
  cap: number | null;
  since: string | null;
  grace: number;
  warn: number;
};

// Owner only: late fee rule and when to flag a forced move-out.
export function LateFeeForm({ rule }: { rule: LateFeeRule }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveLateFee, { ok: null, error: null } as LateFeeState);
  const active = rule.kind !== "none";
  // Owner's chosen defaults (2026-12-22) until a rule is saved.
  const [kind, setKind] = useState<LateFeeRule["kind"]>(active ? rule.kind : "daily");
  const [grace, setGrace] = useState(rule.grace);
  const [warn, setWarn] = useState(rule.warn);
  const [amount, setAmount] = useState(active ? rule.amount : 70000);
  // Fee days = from the end of the grace days up to the forced move-out flag.
  const feeDays = Math.max(1, warn - grace);
  const autoCap = amount * feeDays;
  const [capAuto, setCapAuto] = useState(!active || rule.cap === rule.amount * Math.max(1, rule.warn - rule.grace));
  const cap = active && rule.cap != null ? rule.cap : autoCap;
  const digits = (e: React.FormEvent<HTMLDivElement>) => Number(((e.target as HTMLInputElement).value || "").replace(/\D/g, "")) || 0;

  const kinds: [LateFeeRule["kind"], string][] = [
    ["none", t("Tidak ada", "None")],
    ["once", t("Sekali", "Once")],
    ["daily", t("Per hari", "Per day")],
  ];

  return (
    <section id="denda" className="slab scroll-mt-6 space-y-3 rounded-2xl bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-power text-cat-power-ink">
          <Timer className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg">{t("Denda telat", "Late fees")}</h2>
          <p className="text-xs text-stone-600">
            {active
              ? t(`Aktif sejak ${formatDate(rule.since ?? "")}. Hanya untuk sewa yang jatuh tempo sejak tanggal itu.`, `On since ${formatDate(rule.since ?? "", "en")}. Only for rent due from that day.`)
              : t("Belum aktif. Tekan Simpan untuk mulai; tidak berlaku mundur.", "Not on yet. Press Save to start; it never applies to earlier bills.")}
          </p>
        </div>
      </div>
      <form action={action} onSubmit={keepOnError(action)} className="space-y-3">
        <div role="radiogroup" aria-label={t("Bentuk denda", "Fee type")} className="flex gap-1 rounded-2xl bg-seg p-1">
          {kinds.map(([k, label]) => (
            <label key={k} className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl text-sm font-semibold text-stone-600 hover:text-stone-900 has-checked:bg-key has-checked:text-emerald-800 has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-emerald-600">
              <input type="radio" name="late_fee_kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
        {kind !== "none" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-stone-800" htmlFor="late-fee-amount">
              {kind === "daily" ? t("Denda per hari", "Fee per day") : t("Denda", "Fee")}
              <div className="mt-1" onInput={(e) => setAmount(digits(e))}><MoneyInput id="late-fee-amount" name="late_fee_amount" defaultValue={amount} /></div>
            </label>
            {kind === "daily" && (
              <label className="block text-sm font-semibold text-stone-800" htmlFor="late-fee-cap">
                {t("Batas maksimal", "Cap")}
                {capAuto ? (
                  <>
                    <input type="hidden" name="late_fee_cap" value={autoCap} />
                    <p className="mt-1 flex min-h-11 items-center rounded-lg bg-stone-50 px-3 text-sm tabular-nums text-stone-800 ring-1 ring-stone-200">
                      {rupiah(autoCap)} <span className="ml-1 font-normal text-stone-500">({feeDays} × {rupiah(amount)})</span>
                    </p>
                  </>
                ) : (
                  <div className="mt-1"><MoneyInput id="late-fee-cap" name="late_fee_cap" defaultValue={cap} required={false} placeholder={t("tanpa batas", "no cap")} /></div>
                )}
                <span className="mt-1 flex items-center gap-2 text-xs font-normal text-stone-600">
                  <input type="checkbox" checked={capAuto} onChange={(e) => setCapAuto(e.target.checked)} className="h-4 w-4 accent-emerald-700" />
                  {t("Otomatis: sampai tanda keluar paksa", "Automatic: up to the forced move-out flag")}
                </span>
              </label>
            )}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-semibold text-stone-800">
            {t("Hari tanpa denda", "Days with no fee")}
            <input name="grace_days" type="number" min={0} max={30} value={grace} onChange={(e) => setGrace(Number(e.target.value))} className={inputClass + " mt-1"} />
          </label>
          <label className="block text-sm font-semibold text-stone-800">
            {t("Tanda keluar paksa setelah (hari telat)", "Flag forced move-out after (days late)")}
            <input name="evict_warn_days" type="number" min={3} max={90} value={warn} onChange={(e) => setWarn(Number(e.target.value))} className={inputClass + " mt-1"} />
          </label>
        </div>
        <ol className="grid grid-cols-3 gap-1.5 text-center text-xs" aria-label={t("Urutan setelah jatuh tempo", "What happens after the due date")}>
          <li className="rounded-lg bg-emerald-50 px-2 py-2 text-emerald-900 ring-1 ring-emerald-200">
            <span className="block font-bold">{t(`Hari 1–${grace}`, `Days 1–${grace}`)}</span>
            {t("belum didenda", "no fee")}
          </li>
          <li className="rounded-lg bg-gold-50 px-2 py-2 text-stone-800 ring-1 ring-gold-200">
            <span className="block font-bold">{t(`Hari ${grace + 1}–${warn}`, `Days ${grace + 1}–${warn}`)}</span>
            {kind === "daily" ? t(`${rupiah(amount)}/hari`, `${rupiah(amount)}/day`) : kind === "once" ? rupiah(amount) : t("tanpa denda", "no fee")}
          </li>
          <li className="rounded-lg bg-red-50 px-2 py-2 text-red-900 ring-1 ring-red-200">
            <span className="block font-bold">{t(`Hari ${warn}`, `Day ${warn}`)}</span>
            {t("belum bayar → keluar paksa", "still unpaid → forced move-out")}
          </li>
        </ol>
        <p className="text-xs text-stone-500">{t("Denda baru jadi tagihan setelah Anda menekan Tagih denda di halaman Bayar.", "A fee only becomes a bill when you press Charge fee on the Bills page.")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className="key key-teal key-small min-h-11 rounded-lg px-4 text-sm font-semibold">
            {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
          </button>
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
