"use client";

import { useActionState, useState } from "react";
import { HandPlatter, MessageCircle, Plus } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { keepOnError } from "@/lib/submit";
import { DateInput, Field, FormError, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { BlurredAmount } from "@/components/money-blur";
import { rupiahText } from "@/lib/money-client";
import { locale } from "@/lib/i18n-shared";
import { qtyText } from "@/lib/services";
import { recordTenantService, type ServiceState } from "../../services-actions";

type Option = { id: string; name: string; unit: string; price: number | null }; // price null = staff
type Job = { id: string; done_on: string; name: string; quantity: number; unit: string; amount: number | null };

// Services for the current tenant (galon, gas, laundry…): recent ones and a
// short form. Each becomes a bill due that day. Staff see no amounts.
export function TenantServices({
  code,
  tenancyId,
  today,
  minDate,
  options,
  jobs,
}: {
  code: string;
  tenancyId: string;
  today: string;
  minDate: string;
  options: Option[];
  jobs: Job[];
}) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [serviceId, setServiceId] = useState(options[0]?.id ?? "");
  const [qty, setQty] = useState("1");
  const [state, action, pending] = useActionState(recordTenantService.bind(null, code, tenancyId), { error: null } as ServiceState);
  const [shownFor, setShownFor] = useState<ServiceState | null>(null);
  const justSaved = Boolean(state.ok) && state !== shownFor;
  const picked = options.find((o) => o.id === serviceId);
  const q = Number(qty.replace(",", "."));
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

  if (options.length === 0 && jobs.length === 0) return null;
  return (
    <section aria-labelledby="layanan" className="mt-6 border-t border-stone-200 pt-5">
      <h3 id="layanan" className="flex items-center gap-2 text-base font-semibold">
        <HandPlatter className="h-5 w-5 text-emerald-700" aria-hidden="true" />
        {t("Layanan", "Services")}
      </h3>

      {jobs.length > 0 && (
        <ul className="mt-3 divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">
          {jobs.map((j) => (
            <li key={j.id} className="flex flex-wrap items-baseline justify-between gap-x-4 px-3 py-2.5 text-sm">
              <span className="text-stone-800">
                {fmt(j.done_on)} · {j.name} {qtyText(j.quantity)} {j.unit}
              </span>
              <span className="font-semibold tabular-nums text-stone-900">
                {j.amount !== null ? rupiahText(j.amount) : <BlurredAmount sample="Rp00.000" />}
              </span>
            </li>
          ))}
        </ul>
      )}

      {justSaved && state.ok && (
        <div role="status" className="mt-3 space-y-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <p>{state.ok}</p>
          {state.wa && (
            <a href={state.wa} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {t("Kirim tagihan ke WA penghuni", "Send the bill to the tenant on WhatsApp")}
            </a>
          )}
        </div>
      )}

      {options.length === 0 ? null : !open || justSaved ? (
        <button
          type="button"
          onClick={() => { setOpen(true); setShownFor(state); setQty("1"); }}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-emerald-800 ring-1 ring-stone-300 hover:bg-stone-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("Tambah layanan", "Add a service")}
        </button>
      ) : (
        <form onSubmit={keepOnError(action)} className="mt-3 space-y-4 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("Layanan", "Service")} htmlFor="ts_service" error={errorFor(state, "ts_service")}>
              <select id="ts_service" name="service_id" value={serviceId} onChange={(e) => setServiceId(e.target.value)} className={inputClass}>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </Field>
            <Field label={t(`Jumlah (${picked?.unit ?? ""})`, `Amount (${picked?.unit ?? ""})`)} htmlFor="ts_qty" error={errorFor(state, "ts_qty")}>
              <input id="ts_qty" name="quantity" inputMode="decimal" required value={qty} onChange={(e) => setQty(e.target.value)}
                className={inputClass} {...invalidProps(state, "ts_qty")} />
            </Field>
            <Field label={t("Tanggal", "Date")} htmlFor="ts_date" error={errorFor(state, "ts_date")}>
              <DateInput id="ts_date" name="done_on" required min={minDate} max={today} defaultValue={today} invalid={invalidProps(state, "ts_date")} />
            </Field>
          </div>
          <Field label={t("Catatan (opsional)", "Note (optional)")} htmlFor="ts_note">
            <input id="ts_note" name="note" maxLength={60} className={inputClass} />
          </Field>
          {picked?.price != null && q > 0 && (
            <p className="text-sm text-stone-700">
              {t("Ditagihkan:", "Billed:")}{" "}
              <strong className="font-display text-base tabular-nums">{rupiahText(Math.round(Math.round(q * 10) / 10 * picked.price))}</strong>{" "}
              <span className="text-stone-500">({qtyText(Math.round(q * 10) / 10)} × {rupiahText(picked.price)})</span>
            </p>
          )}
          <FormError state={state} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
              {pending ? t("Menyimpan…", "Saving…") : t("Simpan dan tagihkan", "Save and bill")}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50">
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
