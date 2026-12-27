"use client";

import { useActionState, useState } from "react";
import { Check, Plus, TriangleAlert, X } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { DateInput, Field, FormError, inputClass } from "@/components/form-fields";
import { keepOnError } from "@/lib/submit";
import { saveHandover, type HandoverState } from "./handover-actions";

export type HandoverItem = { name: string; ok: boolean; note: string };
export type HandoverRow = { moment: "in" | "out"; done_on: string; items: HandoverItem[]; power_meter: string | null; water_meter: string | null; keys: number | null; note: string | null };

export function HandoverForm({ code, tenancyId, names, saved, today }: { code: string; tenancyId: string; names: string[]; saved: Record<"in" | "out", HandoverRow | null>; today: string }) {
  const t = useT();
  const [open, setOpen] = useState<"in" | "out" | null>(null);
  const label = { in: t("Saat masuk", "Move-in"), out: t("Saat keluar", "Move-out") };
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {(["in", "out"] as const).map((m) => (
          <button key={m} type="button" aria-expanded={open === m} onClick={() => setOpen(open === m ? null : m)}
            className={"key key-small min-h-11 rounded-lg px-4 text-sm font-semibold " + (open === m ? "key-teal key-down" : "key-plain")}>
            {saved[m] ? t(`Ubah: ${label[m].toLowerCase()}`, `Edit: ${label[m].toLowerCase()}`) : label[m]}
          </button>
        ))}
      </div>
      {open && <Sheet key={open} moment={open} code={code} tenancyId={tenancyId} names={names} row={saved[open]} today={today} onSaved={() => setOpen(null)} />}
    </div>
  );
}

function Sheet({ moment, code, tenancyId, names, row, today, onSaved }: { moment: "in" | "out"; code: string; tenancyId: string; names: string[]; row: HandoverRow | null; today: string; onSaved: () => void }) {
  const t = useT();
  const [items, setItems] = useState<HandoverItem[]>(row?.items ?? names.map((name) => ({ name, ok: true, note: "" })));
  const [extra, setExtra] = useState("");
  const [state, action, pending] = useActionState(async (prev: HandoverState, form: FormData) => {
    const r = await saveHandover(code, tenancyId, moment, prev, form);
    if (!r.error) onSaved();
    return r;
  }, { error: null } as HandoverState);
  const set = (i: number, patch: Partial<HandoverItem>) => setItems((xs) => xs.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const add = () => {
    const name = extra.trim().slice(0, 40);
    if (name && !items.some((x) => x.name.toLowerCase() === name.toLowerCase()) && items.length < 30) setItems([...items, { name, ok: true, note: "" }]);
    setExtra("");
  };
  return (
    <form onSubmit={keepOnError(action)} className="mt-3 space-y-3 rounded-xl p-4 ring-1 ring-stone-200">
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <ul className="space-y-2">
        {items.map((x, i) => (
          <li key={x.name} className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-1 text-sm font-medium text-stone-900">{x.name}</span>
            <button type="button" aria-pressed={x.ok} onClick={() => set(i, { ok: !x.ok })}
              className={"inline-flex min-h-11 min-w-24 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold " + (x.ok ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200" : "bg-gold-50 text-gold-700 ring-1 ring-gold-200")}>
              {x.ok ? <Check className="h-4 w-4" aria-hidden="true" /> : <TriangleAlert className="h-4 w-4" aria-hidden="true" />}
              {x.ok ? t("Baik", "Good") : t("Ada masalah", "Problem")}
            </button>
            <button type="button" onClick={() => setItems(items.filter((_, k) => k !== i))} disabled={items.length === 1} aria-label={t(`Hapus ${x.name}`, `Remove ${x.name}`)} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-red-700 disabled:opacity-40"><X className="h-4 w-4" aria-hidden="true" /></button>
            {!x.ok && <input value={x.note} onChange={(e) => set(i, { note: e.target.value })} maxLength={80} aria-label={t(`Masalah ${x.name}`, `Problem with ${x.name}`)} placeholder={t("Apa masalahnya?", "What's wrong?")} className={inputClass + " basis-full"} />}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input value={extra} onChange={(e) => setExtra(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} maxLength={40} aria-label={t("Hal lain yang dicek", "Something else to check")} placeholder={t("Hal lain, mis. pompa air", "Something else, e.g. water pump")} className={inputClass} />
        <button type="button" onClick={add} className="key key-plain key-small inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold"><Plus className="h-4 w-4" aria-hidden="true" />{t("Tambah", "Add")}</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("Tanggal", "Date")} htmlFor="done_on"><DateInput id="done_on" name="done_on" required max={today} defaultValue={row?.done_on ?? today} /></Field>
        <Field label={t("Meteran listrik", "Power meter")} htmlFor="power_meter"><input id="power_meter" name="power_meter" inputMode="decimal" maxLength={20} defaultValue={row?.power_meter ?? ""} className={inputClass} /></Field>
        <Field label={t("Meteran air", "Water meter")} htmlFor="water_meter"><input id="water_meter" name="water_meter" inputMode="decimal" maxLength={20} defaultValue={row?.water_meter ?? ""} className={inputClass} /></Field>
        <Field label={t("Jumlah kunci", "Keys")} htmlFor="keys"><input id="keys" name="keys" type="number" inputMode="numeric" min={0} max={50} defaultValue={row?.keys ?? ""} className={inputClass} /></Field>
      </div>
      <Field label={t("Catatan (opsional)", "Notes (optional)")} htmlFor="handover_note"><input id="handover_note" name="note" maxLength={500} defaultValue={row?.note ?? ""} className={inputClass} /></Field>
      <FormError state={state} />
      <button type="submit" disabled={pending} className="key key-teal key-small min-h-11 rounded-lg px-5 text-sm font-semibold">{pending ? t("Menyimpan…", "Saving…") : t("Simpan serah terima", "Save handover")}</button>
    </form>
  );
}
