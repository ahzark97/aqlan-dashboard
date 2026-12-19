"use client";

import { useActionState, useState, type ReactNode } from "react";
import { shrinkImage } from "@/lib/shrink-image";
import { addTenant, type TenantFormState } from "./actions";

type Defaults = { rateSingle: number; rateCouple: number; deposit: number; today: string };

const input =
  "block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10";

const FILE_FIELDS = ["ktp_tenant", "ktp_husband", "marriage_book"] as const;

export function TenantForm({ code, defaults }: { code: string; defaults: Defaults }) {
  const [state, formAction, pending] = useActionState(addTenant.bind(null, code), { error: null } as TenantFormState);
  const [couple, setCouple] = useState(false);
  const [hasIntro, setHasIntro] = useState(false);
  const [existing, setExisting] = useState(true);
  const [preparing, setPreparing] = useState(false);
  const busy = pending || preparing;

  // Shrink photos in the browser before they are sent.
  async function submit(formData: FormData) {
    setPreparing(true);
    try {
      for (const name of FILE_FIELDS) {
        const f = formData.get(name);
        if (f instanceof File && f.size > 0) formData.set(name, await shrinkImage(f));
      }
    } finally {
      setPreparing(false);
    }
    formAction(formData);
  }

  return (
    <form action={submit} className="space-y-6">
      <Panel title="Penghuni">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap (sesuai KTP)" htmlFor="full_name">
            <input id="full_name" name="full_name" required autoComplete="off" className={input} />
          </Field>
          <Field label="Nomor WhatsApp" htmlFor="whatsapp">
            <input id="whatsapp" name="whatsapp" required inputMode="tel" placeholder="0812 3456 7890" className={input} />
          </Field>
          <Field label="Pekerjaan (opsional)" htmlFor="occupation">
            <input id="occupation" name="occupation" className={input} />
          </Field>
          <div />
          <Field label="Kontak darurat (opsional)" htmlFor="emergency_contact_name">
            <input id="emergency_contact_name" name="emergency_contact_name" placeholder="Nama" className={input} />
          </Field>
          <Field label="Nomor kontak darurat" htmlFor="emergency_contact_phone">
            <input id="emergency_contact_phone" name="emergency_contact_phone" inputMode="tel" className={input} />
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
          <Field label="Nama suami (sesuai KTP)" htmlFor="husband_name">
            <input id="husband_name" name="husband_name" required className={input} />
          </Field>
        )}
      </Panel>

      <Panel title="Dokumen">
        <p className="text-sm text-stone-600">
          Foto disimpan di penyimpanan privat dan hanya bisa dibuka oleh akun pemilik.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <FileField name="ktp_tenant" label={couple ? "KTP istri" : "KTP penghuni"} />
          {couple && <FileField name="ktp_husband" label="KTP suami" />}
          {couple && <FileField name="marriage_book" label="Buku nikah" />}
        </div>
        <label className="flex items-start gap-3 rounded-xl bg-gold-50 p-3 text-sm text-stone-800 ring-1 ring-gold-200">
          <input type="checkbox" name="docs_checked" required className="mt-0.5 h-4 w-4 accent-emerald-700" />
          Saya sudah mencocokkan foto dengan dokumen aslinya (nama dan wajah sesuai).
        </label>
      </Panel>

      <Panel title="Sewa">
        <label className="flex items-start gap-3 rounded-xl p-3 ring-1 ring-stone-200 has-checked:bg-emerald-50 has-checked:ring-emerald-600">
          <input type="checkbox" name="existing" checked={existing} onChange={(e) => setExisting(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-emerald-700" />
          <span>
            <span className="block text-sm font-medium text-stone-900">Penghuni lama</span>
            <span className="block text-xs text-stone-600">
              Sudah tinggal sebelum aplikasi dipakai. Sewa yang sudah jatuh tempo dan deposit dicatat lunas;
              tagihan dimulai dari jatuh tempo berikutnya.
            </span>
          </span>
        </label>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Tanggal masuk (= tanggal jatuh tempo)" htmlFor="start_date">
            <input id="start_date" name="start_date" type="date" required max={existing ? defaults.today : undefined}
              defaultValue={existing ? undefined : defaults.today} className={input} />
          </Field>
          <Field label="Sewa per bulan" htmlFor="monthly_rate">
            <Money key={couple ? "c" : "s"} name="monthly_rate" value={couple ? defaults.rateCouple : defaults.rateSingle} />
          </Field>
          <Field label="Deposit" htmlFor="deposit">
            <Money name="deposit" value={defaults.deposit} />
          </Field>
        </div>

        <label className="flex items-center gap-3 text-sm text-stone-800">
          <input type="checkbox" name="has_intro" checked={hasIntro} onChange={(e) => setHasIntro(e.target.checked)}
            className="h-4 w-4 accent-emerald-700" />
          Ada harga promo di bulan-bulan pertama
        </label>
        {hasIntro && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Harga promo per bulan" htmlFor="intro_rate">
              <Money name="intro_rate" value={null} />
            </Field>
            <Field label="Berlaku berapa bulan pertama" htmlFor="intro_months">
              <input id="intro_months" name="intro_months" type="number" min={1} max={12} defaultValue={3} required className={input} />
            </Field>
          </div>
        )}
      </Panel>

      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-full bg-emerald-700 px-6 py-3 text-base font-semibold text-cream shadow-sm hover:bg-emerald-800 disabled:opacity-60 sm:w-auto"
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

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-stone-700">
        {label}
      </label>
      {children}
    </div>
  );
}

function Money({ name, value }: { name: string; value: number | null }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm text-stone-500">Rp</span>
      <input id={name} name={name} inputMode="numeric" required autoComplete="off"
        defaultValue={value == null ? "" : value.toLocaleString("id-ID")} className={input + " pl-10"} />
    </div>
  );
}

function Choice(props: { name: string; value: string; checked: boolean; onChange: () => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-xl p-3 ring-1 ring-stone-200 has-checked:bg-emerald-50 has-checked:ring-emerald-600">
      <input type="radio" name={props.name} value={props.value} checked={props.checked} onChange={props.onChange}
        className="mt-0.5 accent-emerald-700" />
      <span>
        <span className="block text-sm font-medium text-stone-900">{props.label}</span>
        <span className="block text-xs text-stone-600">{props.hint}</span>
      </span>
    </label>
  );
}

function FileField({ name, label }: { name: string; label: string }) {
  const [fileName, setFileName] = useState<string | null>(null);
  return (
    <label className="flex cursor-pointer flex-col gap-1 rounded-2xl border-2 border-dashed border-stone-300 p-4 text-center hover:border-emerald-400 has-[input:focus-visible]:border-gold-500">
      <span className="text-sm font-medium text-stone-900">{label}</span>
      <span className="truncate text-xs text-stone-500">{fileName ?? "Ketuk untuk memotret atau memilih file"}</span>
      <input
        type="file"
        name={name}
        required
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="sr-only"
        onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
      />
    </label>
  );
}
