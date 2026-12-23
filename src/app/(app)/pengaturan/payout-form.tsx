"use client";

import { useActionState, useState } from "react";
import { Plus, QrCode, Smartphone, Landmark, X } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { inputClass } from "@/components/form-fields";
import { payoutLine, type Payout, type PayoutKind } from "@/lib/payout";
import { savePayouts, type PayoutState } from "./payout-actions";

type Row = Omit<Payout, "id"> & { key: number };
let key = 0;

// Owner only: up to 2 extra ways to pay next to the main bank account
// (e-wallet, QRIS, another bank). They go in WhatsApp bills after the bank.
export function PayoutForm({ payouts, mainLine }: { payouts: Payout[]; mainLine: string | null }) {
  const t = useT();
  const [state, action, pending] = useActionState(savePayouts, { ok: null, error: null } as PayoutState);
  const [rows, setRows] = useState<Row[]>(() => payouts.map((p) => ({ ...p, key: key++ })));
  const set = (k: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...patch } : r)));
  const KINDS: [PayoutKind, string, typeof Landmark][] = [
    ["ewallet", "E-wallet", Smartphone],
    ["qris", "QRIS", QrCode],
    ["bank", t("Bank lain", "Another bank"), Landmark],
  ];
  const lines = [mainLine, ...rows.filter((r) => r.name.trim().length >= 2).map(payoutLine)].filter(Boolean);

  return (
    <section id="s-payout" className="scroll-mt-6 space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cat-online text-cat-online-ink">
          <Smartphone className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base">{t("Cara bayar lain", "Other ways to pay")}</h2>
          <p className="text-xs text-stone-600">
            {t("Selain rekening di atas, maksimal 2: e-wallet, QRIS, atau bank lain.", "Besides the account above, up to 2: e-wallet, QRIS or another bank.")}
          </p>
        </div>
      </div>
      <form action={action} className="space-y-3">
        {rows.map((r) => (
          <div key={r.key} className="space-y-2 rounded-xl p-3 ring-1 ring-stone-200">
            <input type="hidden" name="kind" value={r.kind} />
            <div className="flex items-center gap-2">
              <div role="group" aria-label={t("Jenis", "Type")} className="grid flex-1 grid-cols-3 gap-1.5">
                {KINDS.map(([k, label, Icon]) => (
                  <button key={k} type="button" aria-pressed={r.kind === k} onClick={() => set(r.key, { kind: k })}
                    className={"inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold ring-1 " +
                      (r.kind === k ? "bg-brand text-cream ring-brand" : "bg-white text-stone-700 ring-stone-300 hover:bg-stone-50")}>
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                aria-label={t("Hapus", "Remove")}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-red-700">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className={"grid gap-2 " + (r.kind === "qris" ? "" : "sm:grid-cols-3")}>
              <input name="name" value={r.name} onChange={(e) => set(r.key, { name: e.target.value })} required maxLength={60}
                aria-label={r.kind === "qris" ? t("Catatan QRIS", "QRIS note") : t("Nama", "Name")}
                placeholder={r.kind === "qris" ? t("QRIS, minta gambarnya ke penjaga", "QRIS, ask the caretaker for the code") : r.kind === "ewallet" ? "DANA" : "Mandiri"}
                className={inputClass} />
              {r.kind === "qris" ? (
                <>
                  <input type="hidden" name="number" value="" />
                  <input type="hidden" name="holder" value="" />
                </>
              ) : (
                <>
                  <input name="number" value={r.number ?? ""} onChange={(e) => set(r.key, { number: e.target.value })} inputMode="numeric" autoComplete="off"
                    aria-label={r.kind === "ewallet" ? t("Nomor HP e-wallet", "E-wallet phone number") : t("Nomor rekening", "Account number")}
                    placeholder={r.kind === "ewallet" ? t("Nomor HP", "Phone number") : t("Nomor rekening", "Account number")}
                    className={inputClass + " tabular-nums"} />
                  <input name="holder" value={r.holder ?? ""} onChange={(e) => set(r.key, { holder: e.target.value })} maxLength={80}
                    aria-label={t("Atas nama", "Account holder")} placeholder={t("Atas nama", "Account holder")} className={inputClass} />
                </>
              )}
            </div>
          </div>
        ))}
        {rows.length < 2 && (
          <button type="button" onClick={() => setRows((rs) => [...rs, { key: key++, kind: "ewallet", name: "", number: null, holder: null }])}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-sm font-semibold text-stone-700 hover:border-brand hover:text-brand">
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("Tambah cara bayar", "Add a way to pay")}
          </button>
        )}
        {lines.length > 0 && (
          <p className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600">
            {t("Di pesan WhatsApp: ", "In WhatsApp messages: ")}
            <span className="text-stone-800">{t("Mohon dibayar lewat ", "Please pay via ")}{lines.join(t(" atau ", " or "))}</span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
            {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
          </button>
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
