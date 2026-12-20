"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { shrinkImage } from "@/lib/shrink-image";
import { normalizeWhatsapp } from "@/lib/phone";
import { focusField, keepOnError } from "@/lib/submit";
import { DateInput, Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { addTenant, type TenantFormState } from "./actions";

type Defaults = { rateSingle: number; rateCouple: number; deposit: number; today: string };

const FILE_FIELDS = ["ktp_tenant", "ktp_husband", "marriage_book"] as const;

export function TenantForm({ code, defaults }: { code: string; defaults: Defaults }) {
  const [serverState, formAction, pending] = useActionState(addTenant.bind(null, code), { error: null } as TenantFormState);
  const [localState, setLocalState] = useState<TenantFormState | null>(null);
  const state = localState ?? serverState;
  const [couple, setCouple] = useState(false);
  const [hasIntro, setHasIntro] = useState(false);
  const [entry, setEntry] = useState<"new" | "existing" | null>(null);
  const [preparing, setPreparing] = useState(false);
  const busy = pending || preparing;

  // After a failed save, jump to the field the message is about.
  useEffect(() => focusField(serverState.field), [serverState]);

  // Checks that need no server, then shrink photos before sending.
  async function prepare(data: FormData) {
    const fail = (error: string, field: string) => {
      setLocalState({ error, field });
      focusField(field);
      return null;
    };
    setLocalState(null);
    if (!normalizeWhatsapp(String(data.get("whatsapp") ?? ""))) {
      return fail("Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.", "whatsapp");
    }
    const emergency = String(data.get("emergency_contact_phone") ?? "").trim();
    if (emergency && !normalizeWhatsapp(emergency)) return fail("Nomor kontak darurat tidak valid.", "emergency_contact_phone");
    if (!data.get("entry")) return fail("Pilih: penghuni baru atau sudah tinggal sebelum aplikasi dipakai.", "entry-new");

    setPreparing(true);
    try {
      for (const name of FILE_FIELDS) {
        const f = data.get(name);
        if (f instanceof File && f.size > 0) data.set(name, await shrinkImage(f));
      }
    } finally {
      setPreparing(false);
    }
    return data;
  }

  return (
    <form onSubmit={keepOnError(formAction, prepare)} className="space-y-6">
      <Panel title="Penghuni">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap (sesuai KTP)" htmlFor="full_name" error={errorFor(state, "full_name")}>
            <input id="full_name" name="full_name" required autoComplete="off" className={inputClass} {...invalidProps(state, "full_name")} />
          </Field>
          <Field label="Nomor WhatsApp" htmlFor="whatsapp" error={errorFor(state, "whatsapp")}>
            <input id="whatsapp" name="whatsapp" required inputMode="tel" autoComplete="off" placeholder="0812 3456 7890"
              className={inputClass} {...invalidProps(state, "whatsapp")} />
          </Field>
          <Field label="Pekerjaan (opsional)" htmlFor="occupation">
            <input id="occupation" name="occupation" className={inputClass} />
          </Field>
          <div className="hidden sm:block" />
          <Field label="Kontak darurat (opsional)" htmlFor="emergency_contact_name">
            <input id="emergency_contact_name" name="emergency_contact_name" placeholder="Nama" className={inputClass} />
          </Field>
          <Field label="Nomor kontak darurat" htmlFor="emergency_contact_phone" error={errorFor(state, "emergency_contact_phone")}>
            <input id="emergency_contact_phone" name="emergency_contact_phone" inputMode="tel" className={inputClass}
              {...invalidProps(state, "emergency_contact_phone")} />
          </Field>
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-stone-700">Tipe penghuni</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <Choice name="occupant_type" value="single" checked={!couple} onChange={() => setCouple(false)}
              label="Putri (single)" hint="Wajib KTP penghuni." />
            <Choice name="occupant_type" value="married_couple" checked={couple} onChange={() => setCouple(true)}
              label="Pasutri" hint="Wajib KTP istri, KTP suami dan buku nikah." />
          </div>
        </fieldset>
        {couple && (
          <Field label="Nama suami (sesuai KTP)" htmlFor="husband_name" error={errorFor(state, "husband_name")}>
            <input id="husband_name" name="husband_name" required className={inputClass} {...invalidProps(state, "husband_name")} />
          </Field>
        )}
      </Panel>

      <Panel title="Dokumen">
        <p className="text-sm text-stone-600">
          Foto disimpan di penyimpanan privat dan hanya bisa dibuka oleh akun pemilik.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <FileField name="ktp_tenant" label={couple ? "KTP istri" : "KTP penghuni"} error={errorFor(state, "ktp_tenant")} />
          {couple && <FileField name="ktp_husband" label="KTP suami" error={errorFor(state, "ktp_husband")} />}
          {couple && <FileField name="marriage_book" label="Buku nikah" error={errorFor(state, "marriage_book")} />}
        </div>
        <label className="flex min-h-11 items-start gap-3 rounded-xl bg-gold-50 p-3 text-sm text-stone-800 ring-1 ring-gold-200">
          <input id="docs_checked" type="checkbox" name="docs_checked" required className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
          Saya sudah mencocokkan foto dengan dokumen aslinya (nama dan wajah sesuai).
        </label>
      </Panel>

      <Panel title="Sewa">
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-stone-700">Penghuni ini…</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <Choice id="entry-new" name="entry" value="new" checked={entry === "new"} onChange={() => setEntry("new")} required
              label="Penghuni baru"
              hint="Baru masuk atau baru memesan. Sewa bulan pertama dan deposit menjadi tagihan." />
            <Choice name="entry" value="existing" checked={entry === "existing"} onChange={() => setEntry("existing")} required
              label="Sudah tinggal sebelum aplikasi dipakai"
              hint="Sewa yang sudah jatuh tempo dan deposit dicatat lunas. Tagihan mulai dari jatuh tempo berikutnya." />
          </div>
          {errorFor(state, "entry-new") && (
            <p className="text-sm font-medium text-red-700">{errorFor(state, "entry-new")}</p>
          )}
        </fieldset>

        {entry && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={entry === "existing" ? "Tanggal masuk dulu (= tanggal jatuh tempo)" : "Tanggal masuk (= tanggal jatuh tempo)"}
                htmlFor="start_date" error={errorFor(state, "start_date")}>
                <DateInput key={entry} id="start_date" name="start_date" required
                  max={entry === "existing" ? defaults.today : undefined}
                  min={entry === "new" ? defaults.today : undefined}
                  defaultValue={entry === "new" ? defaults.today : undefined}
                  invalid={invalidProps(state, "start_date")} />
              </Field>
              <Field label="Sewa per bulan" htmlFor="monthly_rate" error={errorFor(state, "monthly_rate")}>
                <MoneyInput key={couple ? "c" : "s"} id="monthly_rate" name="monthly_rate"
                  defaultValue={couple ? defaults.rateCouple : defaults.rateSingle} invalid={invalidProps(state, "monthly_rate")} />
              </Field>
              <Field label="Deposit" htmlFor="deposit" error={errorFor(state, "deposit")}>
                <MoneyInput id="deposit" name="deposit" defaultValue={defaults.deposit} invalid={invalidProps(state, "deposit")} />
              </Field>
            </div>

            <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
              <input type="checkbox" name="has_intro" checked={hasIntro} onChange={(e) => setHasIntro(e.target.checked)}
                className="h-5 w-5 accent-emerald-700" />
              Ada harga promo di bulan-bulan pertama
            </label>
            {hasIntro && (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Harga promo per bulan" htmlFor="intro_rate" error={errorFor(state, "intro_rate")}>
                  <MoneyInput id="intro_rate" name="intro_rate" invalid={invalidProps(state, "intro_rate")} />
                </Field>
                <Field label="Berlaku berapa bulan pertama" htmlFor="intro_months" error={errorFor(state, "intro_months")}>
                  <input id="intro_months" name="intro_months" type="number" min={1} max={12} defaultValue={3} required
                    className={inputClass} {...invalidProps(state, "intro_months")} />
                </Field>
              </div>
            )}
          </>
        )}
      </Panel>

      <FormError state={state} />

      <button
        type="submit"
        disabled={busy}
        className="min-h-12 w-full rounded-full bg-emerald-700 px-6 py-3 text-base font-semibold text-cream shadow-sm hover:bg-emerald-800 disabled:opacity-60 sm:w-auto"
      >
        {preparing ? "Menyiapkan foto…" : pending ? "Menyimpan…" : "Simpan penghuni"}
      </button>
    </form>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
      <h2 className="text-lg">{title}</h2>
      {children}
    </section>
  );
}

function Choice(props: {
  id?: string;
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  hint: string;
  required?: boolean;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer gap-3 rounded-xl p-3 ring-1 ring-stone-200 has-checked:bg-emerald-50 has-checked:ring-2 has-checked:ring-emerald-600">
      <input id={props.id} type="radio" name={props.name} value={props.value} checked={props.checked} onChange={props.onChange}
        required={props.required} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
      <span>
        <span className="block text-sm font-medium text-stone-900">{props.label}</span>
        <span className="block text-xs text-stone-600">{props.hint}</span>
      </span>
    </label>
  );
}

// Upload box that shows the picked photo, so a wrong or blurry photo is
// caught before "sudah dicocokkan" is ticked.
function FileField({ name, label, error }: { name: string; label: string; error?: string | null }) {
  const [picked, setPicked] = useState<{ name: string; url: string | null } | null>(null);

  useEffect(() => () => {
    if (picked?.url) URL.revokeObjectURL(picked.url);
  }, [picked]);

  return (
    <div className="space-y-1.5">
      <label
        className={
          "relative flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 p-3 text-center has-[input:focus-visible]:border-gold-500 " +
          (error ? "border-red-500 " : picked ? "border-emerald-600 bg-emerald-50 " : "border-dashed border-stone-300 hover:border-emerald-400 ")
        }
      >
        <span className="text-sm font-medium text-stone-900">{label}</span>
        {picked?.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of a picked file
          <img src={picked.url} alt={`Pratinjau ${label}`} className="h-24 w-full rounded-lg object-contain" />
        ) : (
          <span className="max-w-full truncate text-xs text-stone-500">{picked?.name ?? "Ketuk untuk memotret atau memilih file"}</span>
        )}
        {picked && <span className="text-xs font-semibold text-emerald-800 underline underline-offset-2">Ganti foto</span>}
        <input
          id={name}
          type="file"
          name={name}
          required
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setPicked(f ? { name: f.name, url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null } : null);
          }}
        />
      </label>
      {error && <p className="text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
