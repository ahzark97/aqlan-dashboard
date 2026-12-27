"use client";

import { useActionState, useState } from "react";
import { Check, Wind } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { DateInput, Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { SHARED_CODE } from "@/lib/facilities";
import { rupiah } from "@/lib/format";
import { keepOnError } from "@/lib/submit";
import { serviceAcs, type FacilityState } from "./actions";

export type AcUnit = { id: string; place: string; due: boolean };

// Owner: one form for every AC the technician did today, instead of opening
// each room. The ones that are due start ticked.
export function ServiceAll({ acs, today }: { acs: AcUnit[]; today: string }) {
  const t = useT();
  const due = acs.filter((a) => a.due);
  const start = () => new Set((due.length ? due : acs).map((a) => a.id));
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(start);
  const [cost, setCost] = useState(0);
  const [ok, setOk] = useState<string | null>(null);
  const [state, action, pending] = useActionState(async (prev: FacilityState, form: FormData) => {
    const r = await serviceAcs(prev, form);
    if (!r.error) { setOpen(false); setOk(r.ok ?? null); }
    return r;
  }, { error: null } as FacilityState);
  const flip = (id: string) => setPicked((old) => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; });
  const all = picked.size === acs.length;

  if (!open) return (
    <>
      <button type="button" onClick={() => { setPicked(start()); setCost(0); setOk(null); setOpen(true); }} className="key key-teal key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
        <Wind className="h-4 w-4" aria-hidden="true" />
        {t("Catat servis semua", "Record service for all")}
      </button>
      {ok && <p role="status" className="self-center text-sm font-medium text-emerald-800">{ok}</p>}
    </>
  );
  return (
    <form onSubmit={keepOnError(action)} className="w-full space-y-4 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
      <fieldset>
        <div className="mb-2 flex items-center justify-between gap-3">
          <legend className="contents"><span className="text-sm font-semibold text-stone-800">{t("AC yang sudah diservis", "ACs that were serviced")}</span></legend>
          <button type="button" onClick={() => setPicked(all ? new Set() : new Set(acs.map((a) => a.id)))} className="min-h-11 rounded-lg px-2 text-sm font-semibold text-emerald-800 hover:underline">
            {all ? t("Kosongkan", "Clear") : t("Pilih semua", "Select all")}
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
          {acs.map((a) => (
            <label key={a.id} className={"flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-semibold ring-1 focus-within:ring-2 focus-within:ring-brand " + (picked.has(a.id) ? "bg-emerald-100 text-emerald-900 ring-emerald-300" : "bg-white text-stone-700 ring-stone-200")}>
              <input type="checkbox" name="item" value={a.id} checked={picked.has(a.id)} onChange={() => flip(a.id)} className="sr-only" />
              {picked.has(a.id) && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              {a.place === SHARED_CODE ? t("Bersama", "Shared") : a.place}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("Tanggal servis", "Service date")} htmlFor="ac-date">
          <DateInput id="ac-date" name="event_date" max={today} defaultValue={today} required />
        </Field>
        <Field label={t("Biaya per AC (opsional)", "Cost per AC (optional)")} htmlFor="ac-cost" error={errorFor(state, "ac-cost")}>
          <div onChange={(e) => setCost(Number((e.target as HTMLInputElement).value.replace(/\D/g, "")))}><MoneyInput id="ac-cost" name="cost" required={false} invalid={invalidProps(state, "ac-cost")} /></div>
        </Field>
        <Field label={t("Catatan (opsional)", "Notes (optional)")} htmlFor="ac-note">
          <input id="ac-note" name="notes" maxLength={200} placeholder={t("mis. cuci AC, tambah freon", "e.g. cleaned, freon topped up")} className={inputClass} />
        </Field>
      </div>
      {cost > 0 && picked.size > 0 && <p className="text-sm text-stone-700">{t(`Total ${picked.size} AC: `, `Total for ${picked.size}: `)}<strong className="font-semibold tabular-nums">{rupiah(cost * picked.size)}</strong>{t(", masuk ke biaya perbaikan.", ", counted as repair costs.")}</p>}
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending || !picked.size} className="key key-teal key-small min-h-11 rounded-lg px-5 text-sm font-semibold disabled:opacity-60">
          {pending ? t("Menyimpan…", "Saving…") : t(`Simpan ${picked.size} AC`, `Save ${picked.size}`)}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="key key-plain key-small min-h-11 rounded-lg px-5 text-sm font-semibold">{t("Batal", "Cancel")}</button>
      </div>
    </form>
  );
}
