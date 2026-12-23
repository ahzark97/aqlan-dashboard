"use client";

import { useActionState, useState } from "react";
import { Check, Landmark, Pencil, Plus, QrCode, Smartphone, Trash2, Wallet, type LucideIcon } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { SaveButton } from "@/components/save-button";
import { inputClass } from "@/components/form-fields";
import { EWALLETS } from "@/lib/pay-methods";
import { payoutLine, type Payout, type PayoutKind } from "@/lib/payout";
import { savePayouts, type PayoutState } from "./payout-actions";

type Row = Omit<Payout, "id"> & { key: number };
let key = 0;

const LOOK: Record<PayoutKind, { Icon: LucideIcon; tone: string }> = {
  ewallet: { Icon: Smartphone, tone: "bg-cat-online text-cat-online-ink" },
  qris: { Icon: QrCode, tone: "bg-cat-pay text-cat-pay-ink" },
  bank: { Icon: Landmark, tone: "bg-cat-net text-cat-net-ink" },
};
const QRIS_NOTES: [string, string][] = [
  ["QRIS, scan di meja penjaga", "QRIS, scan it at the caretaker's desk"],
  ["QRIS, minta gambarnya lewat WhatsApp", "QRIS, ask for the code on WhatsApp"],
];

// Owner only: up to 2 extra ways to pay next to the main bank account, shown
// as little payment cards. Tenants see all of them in WhatsApp bills.
export function PayoutForm({ payouts, mainLine }: { payouts: Payout[]; mainLine: string | null }) {
  const t = useT();
  const [state, action, pending] = useActionState(savePayouts, { ok: null, error: null } as PayoutState);
  const [rows, setRows] = useState<Row[]>(() => payouts.map((p) => ({ ...p, key: key++ })));
  const [editing, setEditing] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const set = (k: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...patch } : r)));
  const kindName = (k: PayoutKind) => (k === "ewallet" ? "E-wallet" : k === "qris" ? "QRIS" : t("Bank lain", "Another bank"));
  const add = (kind: PayoutKind) => {
    const k = key++;
    setRows((rs) => [...rs, { key: k, kind, name: kind === "qris" ? t(...QRIS_NOTES[0]) : "", number: null, holder: null }]);
    setEditing(k);
    setPicking(false);
  };
  const ready = (r: Row) => r.name.trim().length >= 2 && (r.kind === "qris" || /^\d{5,30}$/.test((r.number ?? "").replace(/[\s.-]/g, "")));
  const lines = [mainLine, ...rows.filter(ready).map(payoutLine)].filter(Boolean) as string[];
  const chip = (on: boolean) =>
    "min-h-11 rounded-full px-3.5 text-sm font-semibold ring-1 " + (on ? "bg-brand text-cream ring-brand" : "bg-white text-stone-700 ring-stone-300 hover:bg-stone-50");

  return (
    <section id="s-payout" className="scroll-mt-6 space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cat-online text-cat-online-ink">
          <Wallet className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base">{t("Cara bayar lain", "Other ways to pay")}</h2>
          <p className="text-xs text-stone-600">{t("Biar penghuni bisa bayar dengan cara favoritnya. Maksimal 2 tambahan.", "Let tenants pay the way they like. Up to 2 extras.")}</p>
        </div>
      </div>

      <form action={action} className="space-y-3">
        {rows.map((r) => (
          <span key={r.key} hidden>
            <input name="kind" value={r.kind} readOnly />
            <input name="name" value={r.name} readOnly />
            <input name="number" value={r.kind === "qris" ? "" : r.number ?? ""} readOnly />
            <input name="holder" value={r.kind === "qris" ? "" : r.holder ?? ""} readOnly />
          </span>
        ))}

        <ul className="grid gap-2.5 sm:grid-cols-2">
          {/* The main account from the card above, for context. */}
          <li className="flex items-center gap-3 rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cat-net text-cat-net-ink">
              <Landmark className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-stone-500">{t("Rekening utama", "Main account")}</span>
              <span className="block truncate text-sm font-semibold text-stone-900">{mainLine ?? t("Belum diisi (kartu di atas)", "Not set yet (card above)")}</span>
            </span>
          </li>

          {rows.map((r) => {
            const { Icon, tone } = LOOK[r.kind];
            if (editing !== r.key) {
              return (
                <li key={r.key} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-200">
                  <span className={"inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl " + tone}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-stone-500">{kindName(r.kind)}</span>
                    <span className="block truncate text-sm font-semibold text-stone-900">{payoutLine(r) || t("Belum lengkap", "Not finished")}</span>
                  </span>
                  <button type="button" onClick={() => setEditing(r.key)} aria-label={t("Ubah", "Edit")}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900">
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              );
            }
            return (
              <li key={r.key} className="space-y-3 rounded-2xl bg-white p-3 ring-2 ring-brand sm:col-span-2">
                <div className="flex items-center gap-3">
                  <span className={"inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl " + tone}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="flex-1 font-semibold text-stone-900">{kindName(r.kind)}</span>
                  <button type="button" onClick={() => { setRows((rs) => rs.filter((x) => x.key !== r.key)); setEditing(null); }}
                    aria-label={t("Hapus", "Remove")} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-700">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {r.kind === "ewallet" && (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("E-wallet apa?", "Which e-wallet?")}>
                    {EWALLETS.map((e) => (
                      <button key={e} type="button" aria-pressed={r.name === e} onClick={() => set(r.key, { name: e })} className={chip(r.name === e)}>{e}</button>
                    ))}
                  </div>
                )}
                {r.kind === "qris" && (
                  <div className="flex flex-wrap gap-1.5">
                    {QRIS_NOTES.map((n) => {
                      const v = t(...n);
                      return <button key={v} type="button" aria-pressed={r.name === v} onClick={() => set(r.key, { name: v })} className={chip(r.name === v)}>{v}</button>;
                    })}
                  </div>
                )}

                <div className={"grid gap-2 " + (r.kind === "qris" ? "" : "sm:grid-cols-3")}>
                  <input value={r.name} onChange={(e) => set(r.key, { name: e.target.value })} maxLength={60}
                    aria-label={r.kind === "qris" ? t("Catatan QRIS", "QRIS note") : t("Nama", "Name")}
                    placeholder={r.kind === "qris" ? t("Tulis catatan sendiri", "Or write your own note") : r.kind === "ewallet" ? t("atau tulis sendiri", "or type one") : "Mandiri"}
                    className={inputClass} />
                  {r.kind !== "qris" && (
                    <>
                      <input value={r.number ?? ""} onChange={(e) => set(r.key, { number: e.target.value })} inputMode="numeric" autoComplete="off"
                        aria-label={r.kind === "ewallet" ? t("Nomor HP", "Phone number") : t("Nomor rekening", "Account number")}
                        placeholder={r.kind === "ewallet" ? t("Nomor HP", "Phone number") : t("Nomor rekening", "Account number")}
                        className={inputClass + " tabular-nums"} />
                      <input value={r.holder ?? ""} onChange={(e) => set(r.key, { holder: e.target.value })} maxLength={80}
                        aria-label={t("Atas nama", "Account holder")} placeholder={t("Atas nama", "Account holder")} className={inputClass} />
                    </>
                  )}
                </div>
                <button type="button" onClick={() => setEditing(null)} disabled={!ready(r)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-stone-100 px-4 text-sm font-semibold text-stone-800 hover:bg-stone-200 disabled:opacity-50">
                  <Check className="h-4 w-4" aria-hidden="true" /> {t("Selesai", "Done")}
                </button>
              </li>
            );
          })}

          {rows.length < 2 && !picking && editing === null && (
            <li>
              <button type="button" onClick={() => setPicking(true)}
                className="flex h-full min-h-[4.25rem] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 text-sm font-semibold text-stone-700 hover:border-brand hover:text-brand">
                <Plus className="h-4 w-4" aria-hidden="true" /> {t("Tambah cara bayar", "Add a way to pay")}
              </button>
            </li>
          )}
        </ul>

        {picking && (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-stone-800">{t("Penghuni bayar pakai apa?", "How do tenants pay?")}</p>
            <div className="grid grid-cols-3 gap-2">
              {(["ewallet", "qris", "bank"] as PayoutKind[]).map((k) => {
                const { Icon, tone } = LOOK[k];
                const note = k === "ewallet" ? "GoPay, DANA, OVO…" : k === "qris" ? t("Scan pakai HP", "Scan with a phone") : t("Rekening kedua", "A second account");
                return (
                  <button key={k} type="button" onClick={() => add(k)}
                    className="group flex flex-col items-center gap-2 rounded-2xl bg-white p-3 text-center ring-1 ring-stone-200 transition-transform hover:-translate-y-0.5 hover:ring-brand">
                    <span className={"inline-flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-110 " + tone}>
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-stone-900">{kindName(k)}</span>
                    <span className="text-xs leading-tight text-stone-500">{note}</span>
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => setPicking(false)} className="min-h-11 rounded-lg px-3 text-sm text-stone-600 hover:bg-stone-100">{t("Batal", "Cancel")}</button>
          </div>
        )}

        {lines.length > 0 && (
          <figure className="rounded-2xl bg-wa-wall p-3">
            <figcaption className="mb-2 flex items-center gap-2 text-xs font-semibold text-stone-600">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#25d366] text-xs font-bold text-white" aria-hidden="true">WA</span>
              {t("Begini penghuni membacanya", "This is what tenants read")}
            </figcaption>
            <p className="ml-auto max-w-[34rem] rounded-2xl rounded-tr-sm bg-wa-bubble px-3.5 py-2.5 text-sm leading-relaxed text-wa-ink shadow-sm">
              {t("Mohon dibayar lewat ", "Please pay via ")}{lines.join(t(" atau ", " or "))} 🙏
            </p>
          </figure>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <SaveButton pending={pending} state={state} />
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
