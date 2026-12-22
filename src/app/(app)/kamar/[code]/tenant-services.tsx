"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { HandPlatter, MessageCircle, Minus, PartyPopper, Plus } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { keepOnError } from "@/lib/submit";
import { DateInput, Field, FormError, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { BlurredAmount } from "@/components/money-blur";
import { ConfirmDelete } from "@/components/confirm-delete";
import { ServiceIcon } from "@/components/service-look";
import { rupiahText } from "@/lib/money-client";
import { locale } from "@/lib/i18n-shared";
import { qtyText } from "@/lib/services";
import { deleteServiceJob, recordTenantService, type ServiceState } from "../../services-actions";

type Option = { id: string; name: string; unit: string; price: number | null }; // price null = staff
type Job = { id: string; done_on: string; name: string; quantity: number; unit: string; amount: number | null };

// Services for the current tenant (galon, gas, laundry…): tap one, set the
// amount, save. Each becomes a bill due that day. Staff see no amounts.
export function TenantServices({
  code,
  tenancyId,
  today,
  minDate,
  options,
  jobs,
  owner,
}: {
  code: string;
  tenancyId: string;
  today: string;
  minDate: string;
  options: Option[];
  jobs: Job[];
  owner: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [qty, setQty] = useState("1");
  const [state, action, pending] = useActionState(recordTenantService.bind(null, code, tenancyId), { error: null } as ServiceState);
  const [shownFor, setShownFor] = useState<ServiceState | null>(null);
  const justSaved = Boolean(state.ok) && state !== shownFor;
  const picked = justSaved ? undefined : options.find((o) => o.id === serviceId);
  const q = Math.round(Number(qty.replace(",", ".")) * 10) / 10;
  const step = (d: number) => setQty(qtyText(Math.max(0.5, Math.round(((Number(qty.replace(",", ".")) || 0) + d) * 10) / 10)));
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
  const choose = (id: string) => { setServiceId(id); setQty("1"); setShownFor(state); };

  if (options.length === 0 && jobs.length === 0 && !owner) return null;
  return (
    <section aria-labelledby="layanan" id="layanan-kamar" className="mt-6 scroll-mt-6 border-t border-stone-200 pt-5">
      <h3 id="layanan" className="flex items-center gap-2 text-base font-semibold">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cat-online text-cat-online-ink" aria-hidden="true">
          <HandPlatter className="h-4 w-4" />
        </span>
        {t("Layanan", "Services")}
      </h3>

      {options.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-stone-300 px-4 py-4 text-sm text-stone-600">
          {t("Belum ada layanan untuk penghuni (galon, gas, laundry…). ", "No tenant services yet (gallons, gas, laundry…). ")}
          {owner && (
            <Link href="/pengaturan?tab=tim#s-layanan" className="font-semibold text-emerald-800 underline">
              {t("Atur di Pengaturan", "Set them up in Settings")}
            </Link>
          )}
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-stone-600">{t("Ketuk layanan yang baru dikerjakan:", "Tap the service that was just done:")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {options.map((o) => {
              const on = picked?.id === o.id;
              return (
                <button key={o.id} type="button" aria-pressed={on} onClick={() => choose(o.id)}
                  className={"inline-flex min-h-11 items-center gap-2 rounded-full py-1 pl-1 pr-4 text-left text-sm ring-1 " +
                    (on ? "bg-brand text-cream ring-brand" : "bg-white text-stone-800 ring-stone-300 hover:ring-stone-400")}>
                  <ServiceIcon name={o.name} kind="tenant" size="sm" />
                  <span>
                    <span className="block font-semibold leading-tight">{o.name}</span>
                    {o.price != null && (
                      <span className={"block text-xs tabular-nums " + (on ? "text-cream/80" : "text-stone-500")}>
                        {rupiahText(o.price)} / {o.unit}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {justSaved && state.ok && (
        <div role="status" className="mt-3 space-y-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <p className="flex items-center gap-2 font-medium">
            <PartyPopper className="h-5 w-5 shrink-0" aria-hidden="true" />
            {state.ok}
          </p>
          {state.wa && (
            <a href={state.wa} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {t("Kirim tagihan ke WA penghuni", "Send the bill to the tenant on WhatsApp")}
            </a>
          )}
        </div>
      )}

      {picked && (
        <form key={picked.id} onSubmit={keepOnError(action)} className="mt-3 space-y-4 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <input type="hidden" name="service_id" value={picked.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t(`Jumlah (${picked.unit})`, `Amount (${picked.unit})`)} htmlFor="ts_qty" error={errorFor(state, "ts_qty")}>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => step(-1)} aria-label={t("Kurangi", "Less")}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-stone-800 ring-1 ring-stone-300 hover:bg-stone-100">
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <input id="ts_qty" name="quantity" inputMode="decimal" required value={qty} onChange={(e) => setQty(e.target.value)}
                  className={inputClass + " text-center font-display text-lg tabular-nums"} {...invalidProps(state, "ts_qty")} />
                <button type="button" onClick={() => step(1)} aria-label={t("Tambah", "More")}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-stone-800 ring-1 ring-stone-300 hover:bg-stone-100">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </Field>
            <Field label={t("Tanggal", "Date")} htmlFor="ts_date" error={errorFor(state, "ts_date")}>
              <DateInput id="ts_date" name="done_on" required min={minDate} max={today} defaultValue={today} invalid={invalidProps(state, "ts_date")} />
            </Field>
          </div>
          <Field label={t("Catatan (opsional)", "Note (optional)")} htmlFor="ts_note">
            <input id="ts_note" name="note" maxLength={60} placeholder={t("mis. antar sore", "e.g. drop off in the evening")} className={inputClass} />
          </Field>
          {picked.price != null && q > 0 && (
            <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-white px-4 py-3 ring-1 ring-stone-200">
              <span className="text-sm text-stone-600">{qtyText(q)} {picked.unit} × {rupiahText(picked.price)}</span>
              <strong className="font-display text-2xl tabular-nums text-stone-900">{rupiahText(Math.round(q * picked.price))}</strong>
            </div>
          )}
          <FormError state={state} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="min-h-11 rounded-full bg-brand px-6 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
              {pending ? t("Menyimpan…", "Saving…") : t("Simpan dan tagihkan", "Save and bill")}
            </button>
            <button type="button" onClick={() => setServiceId(null)} className="min-h-11 rounded-full bg-white px-5 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50">
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}

      {jobs.length > 0 && (
        <ul className="mt-4 divide-y divide-stone-100 rounded-2xl ring-1 ring-stone-200">
          {jobs.map((j) => (
            <li key={j.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <ServiceIcon name={j.name} kind="tenant" size="sm" />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium text-stone-900">{j.name}</span>
                <span className="block text-xs text-stone-600">{fmt(j.done_on)} · {qtyText(j.quantity)} {j.unit}</span>
              </span>
              <span className="text-sm font-semibold tabular-nums text-stone-900">
                {j.amount !== null ? rupiahText(j.amount) : <BlurredAmount sample="Rp00.000" />}
              </span>
              {owner && (
                <ConfirmDelete compact label={t(`Hapus ${j.name}`, `Delete ${j.name}`)} question={t("Hapus? Tagihannya dibatalkan.", "Delete? Its bill is cancelled.")}
                  onConfirm={() => deleteServiceJob(j.id)} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
