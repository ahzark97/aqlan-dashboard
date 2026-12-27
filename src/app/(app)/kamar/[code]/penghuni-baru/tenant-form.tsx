"use client";

import { TermField } from "@/components/term-field";
import { useT } from "@/components/lang-provider";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { shrinkImage } from "@/lib/shrink-image";
import { normalizeWhatsapp } from "@/lib/phone";
import { focusField, keepOnError } from "@/lib/submit";
import { DateInput, Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { addTenant, type TenantFormState } from "./actions";
import { VehicleFields } from "@/components/vehicle-fields";
import type { Parking } from "@/lib/vehicles";
import { perTerm } from "@/lib/rent-term";
import { houseDocs, requiredSummary, type DocLevel, type DocRules } from "@/lib/doc-rules";

type Who = "putri" | "putra" | "pasutri";
type Defaults = { rateSingle: number | null; ratePutra: number | null; rateCouple: number | null; deposit: number | null; today: string; occupants: Who[]; term: number | null; docRules: DocRules; from: string | null; parking: Parking | null };

const FILE_FIELDS = ["ktp_tenant", "ktp_husband", "marriage_book", "other_doc"] as const;

export function TenantForm({ code, defaults }: { code: string; defaults: Defaults }) {
  const [serverState, formAction, pending] = useActionState(addTenant.bind(null, code), { error: null } as TenantFormState);
  const [localState, setLocalState] = useState<TenantFormState | null>(null);
  const state = localState ?? serverState;
  const [who, setWho] = useState<Who>(defaults.occupants[0] ?? "putri");
  const couple = who === "pasutri";
  // Kontrakan: how long one rent period is; null in a kos (a month).
  const [term, setTerm] = useState(defaults.term ?? 1);
  const house = defaults.term !== null;
  const rent = who === "pasutri" ? defaults.rateCouple : who === "putra" ? defaults.ratePutra : defaults.rateSingle;
  const [hasIntro, setHasIntro] = useState(false);
  const [entry, setEntry] = useState<"new" | "existing" | null>(defaults.from ? "new" : null);
  const [preparing, setPreparing] = useState(false);
  const busy = pending || preparing;
  const t = useT();
  const rules = defaults.docRules;
  const otherLabel = rules.otherLabel ?? t("Dokumen lain", "Other document");
  const lv = house ? houseDocs(rules) : {
    ktp: couple ? rules.couple.ktp_tenant : rules.single.ktp_tenant,
    husband: couple ? rules.couple.ktp_husband : ("off" as DocLevel),
    proof: couple ? rules.couple.marriage_proof : ("off" as DocLevel),
    other: couple ? rules.couple.other : rules.single.other,
  };
  const anyDoc = Object.values(lv).some((l) => l !== "off");
  const opt = (l: DocLevel, label: string) => (l === "optional" ? `${label} (${t("opsional", "optional")})` : label);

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
      <Panel title={t("Penghuni", "Tenant")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("Nama lengkap (sesuai KTP)", "Full name (as on KTP)")} htmlFor="full_name" error={errorFor(state, "full_name")}>
            <input id="full_name" name="full_name" required autoComplete="off" className={inputClass} {...invalidProps(state, "full_name")} />
          </Field>
          <Field label={t("Nomor WhatsApp", "WhatsApp number")} htmlFor="whatsapp" error={errorFor(state, "whatsapp")}>
            <input id="whatsapp" name="whatsapp" required inputMode="tel" autoComplete="off" placeholder="0812 3456 7890"
              className={inputClass} {...invalidProps(state, "whatsapp")} />
          </Field>
          <Field label={t("Pekerjaan (opsional)", "Occupation (optional)")} htmlFor="occupation" wide>
            <input id="occupation" name="occupation" className={inputClass} />
          </Field>
          <Field label={t("Kontak darurat (opsional)", "Emergency contact (optional)")} htmlFor="emergency_contact_name">
            <input id="emergency_contact_name" name="emergency_contact_name" placeholder={t("Nama", "Name")} className={inputClass} />
          </Field>
          <Field label={t("Nomor kontak darurat", "Emergency contact number")} htmlFor="emergency_contact_phone" error={errorFor(state, "emergency_contact_phone")}>
            <input id="emergency_contact_phone" name="emergency_contact_phone" inputMode="tel" className={inputClass}
              {...invalidProps(state, "emergency_contact_phone")} />
          </Field>
        </div>

        {defaults.occupants.length <= 1 ? (
          <input type="hidden" name="occupant" value={who} />
        ) : (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-stone-700">{t("Tipe penghuni", "Tenant type")}</legend>
          <div className={"grid gap-2 " + (defaults.occupants.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            {defaults.occupants.map((o) => (
              <Choice key={o} name="occupant" value={o} checked={who === o} onChange={() => setWho(o)}
                label={o === "putri" ? t("Putri", "Woman") : o === "putra" ? t("Putra", "Man") : t("Pasutri", "Married couple")}
                hint={t(...requiredSummary(rules, o === "pasutri", otherLabel))} />
            ))}
          </div>
        </fieldset>
        )}
        {couple && (
          <Field label={t("Nama suami (sesuai KTP)", "Husband's name (as on KTP)")} htmlFor="husband_name" error={errorFor(state, "husband_name")}>
            <input id="husband_name" name="husband_name" required className={inputClass} {...invalidProps(state, "husband_name")} />
          </Field>
        )}
        {defaults.parking && <VehicleFields parking={defaults.parking} />}
      </Panel>

      {anyDoc && (
      <Panel title={t("Dokumen", "Documents")}>
        <p className="text-sm text-stone-600">
          {t(
            "Foto disimpan di penyimpanan privat dan hanya bisa dibuka oleh akun pemilik.",
            "Photos are kept in private storage and only owner accounts can open them.",
          )}
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          {lv.ktp !== "off" && (
            <FileField name="ktp_tenant" required={lv.ktp === "required"}
              label={opt(lv.ktp, couple ? t("KTP istri", "Wife's KTP") : t("KTP penghuni", "Tenant's KTP"))} error={errorFor(state, "ktp_tenant")} />
          )}
          {lv.husband !== "off" && (
            <FileField name="ktp_husband" required={lv.husband === "required"}
              label={opt(lv.husband, t("KTP suami", "Husband's KTP"))} error={errorFor(state, "ktp_husband")} />
          )}
          {/* A kontrakan has a box of its own for the family card. */}
          {lv.proof !== "off" && house && (
            <FileField name="marriage_book" required={lv.proof === "required"} label={opt(lv.proof, t("Buku nikah", "Marriage book"))} error={errorFor(state, "marriage_book")} />
          )}
          {lv.proof !== "off" && !house && (
            <div className="space-y-2">
              <fieldset>
                <legend className="text-sm font-medium text-stone-700">{opt(lv.proof, t("Bukti nikah", "Proof of marriage"))}</legend>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {([["marriage_book", t("Buku nikah", "Marriage book")], ["kk", t("Kartu Keluarga (KK)", "Family card (KK)")]] as const).map(([v, l]) => (
                    <label key={v} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 ring-1 ring-stone-200 has-checked:bg-emerald-50 has-checked:ring-2 has-checked:ring-emerald-600">
                      <input type="radio" name="marriage_proof_type" value={v} defaultChecked={v === "marriage_book"} className="h-5 w-5 accent-emerald-700" />
                      <span className="text-sm font-medium">{l}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <FileField name="marriage_book" required={lv.proof === "required"}
                label={t("Foto buku nikah atau KK", "Photo of the marriage book or KK")} error={errorFor(state, "marriage_book")} />
            </div>
          )}
          {lv.other !== "off" && (
            <FileField name="other_doc" required={lv.other === "required"}
              label={opt(lv.other, otherLabel)} error={errorFor(state, "other_doc")} />
          )}
        </div>
        <label className="flex min-h-11 items-start gap-3 rounded-xl bg-gold-50 p-3 text-sm text-stone-800 ring-1 ring-gold-200">
          <input id="docs_checked" type="checkbox" name="docs_checked" required={Object.values(lv).includes("required")} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
          {t(
            "Saya sudah mencocokkan foto dengan dokumen aslinya (nama dan wajah sesuai).",
            "I have checked the photos against the original documents (name and face match).",
          )}
        </label>
      </Panel>
      )}

      <Panel title={t("Sewa", "Rent")}>
        {defaults.from ? <input type="hidden" name="entry" value="new" /> : (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-stone-700">{t("Penghuni ini…", "This tenant is…")}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <Choice id="entry-new" name="entry" value="new" checked={entry === "new"} onChange={() => setEntry("new")} required
              label={t("Penghuni baru", "New tenant")}
              hint={t("Baru masuk atau baru memesan. Sewa bulan pertama dan deposit menjadi tagihan.", "Just moving in or booking. First month's rent and the deposit become bills.")} />
            <Choice name="entry" value="existing" checked={entry === "existing"} onChange={() => { setEntry("existing"); setHasIntro(false); }} required
              label={t("Sudah tinggal sebelum aplikasi dipakai", "Living here before the app was used")}
              hint={t("Sewa yang sudah jatuh tempo dan deposit dicatat lunas. Tagihan mulai dari jatuh tempo berikutnya.", "Rent already due and the deposit are recorded as paid. Bills start from the next due date.")} />
          </div>
          {errorFor(state, "entry-new") && (
            <p className="text-sm font-medium text-red-700">{errorFor(state, "entry-new")}</p>
          )}
        </fieldset>
        )}

        {entry && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={entry === "existing" ? t("Tanggal masuk dulu (= tanggal jatuh tempo)", "Original move-in date (= due day)") : t("Tanggal masuk (= tanggal jatuh tempo)", "Move-in date (= due day)")}
                htmlFor="start_date" error={errorFor(state, "start_date")}>
                <DateInput key={entry} id="start_date" name="start_date" required
                  max={entry === "existing" ? defaults.today : undefined}
                  min={entry === "new" ? (defaults.from ?? defaults.today) : undefined}
                  defaultValue={entry === "new" ? (defaults.from ?? defaults.today) : undefined}
                  invalid={invalidProps(state, "start_date")} />
              </Field>
              <Field label={t("Sewa", "Rent") + " " + perTerm(term, t)} htmlFor="monthly_rate" error={errorFor(state, "monthly_rate")}>
                <MoneyInput key={who + term} id="monthly_rate" name="monthly_rate"
                  defaultValue={rent === null ? null : Math.round((rent * term) / (defaults.term ?? 1) / 1000) * 1000} placeholder={t("contoh 1.500.000", "e.g. 1.500.000")} invalid={invalidProps(state, "monthly_rate")} />
              </Field>
              <Field label="Deposit" htmlFor="deposit" error={errorFor(state, "deposit")}>
                <MoneyInput id="deposit" name="deposit" defaultValue={defaults.deposit} placeholder={t("contoh 500.000, atau 0", "e.g. 500.000, or 0")} invalid={invalidProps(state, "deposit")} />
              </Field>
            </div>

            {house ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <TermField value={term} onChange={setTerm} />
                <Field label={t("Jumlah orang yang tinggal (opsional)", "People living there (optional)")} htmlFor="household" error={errorFor(state, "household")}>
                  <input id="household" name="household" type="number" inputMode="numeric" min={1} max={30} className={inputClass} {...invalidProps(state, "household")} />
                </Field>
              </div>
            ) : entry === "existing" ? (
              <p className="text-sm text-stone-600">
                {t(
                  "Harga promo bulan pertama hanya untuk penghuni baru. Untuk penghuni lama, tambahkan potongan sewa (misalnya promo Ramadan) dari halaman kamar setelah disimpan.",
                  "First-month promo rates are for new tenants only. For existing tenants, add a rent discount (e.g. a Ramadan promo) from the room page after saving.",
                )}
              </p>
            ) : (
              <>
              <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
                <input type="checkbox" name="has_intro" checked={hasIntro} onChange={(e) => setHasIntro(e.target.checked)}
                  className="h-5 w-5 accent-emerald-700" />
                {t("Ada harga promo di bulan-bulan pertama", "There is a promo rate for the first months")}
              </label>
              {hasIntro && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label={t("Harga promo per bulan", "Promo rate per month")} htmlFor="intro_rate" error={errorFor(state, "intro_rate")}>
                    <MoneyInput id="intro_rate" name="intro_rate" invalid={invalidProps(state, "intro_rate")} />
                  </Field>
                  <Field label={t("Berlaku berapa bulan pertama", "For how many first months")} htmlFor="intro_months" error={errorFor(state, "intro_months")}>
                    <input id="intro_months" name="intro_months" type="number" min={1} max={12} defaultValue={3} required
                      className={inputClass} {...invalidProps(state, "intro_months")} />
                  </Field>
                </div>
              )}
              </>
            )}
          </>
        )}
      </Panel>

      <FormError state={state} />

      <button
        type="submit"
        disabled={busy}
        className="key key-teal min-h-12 w-full rounded-lg px-6 py-3 text-base font-semibold sm:w-auto"
      >
        {preparing ? t("Menyiapkan foto…", "Preparing photo…") : pending ? t("Menyimpan…", "Saving…") : defaults.from ? t("Simpan pesanan", "Save booking") : t("Simpan penghuni", "Save tenant")}
      </button>
    </form>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="slab space-y-4 rounded-2xl bg-white p-5 sm:p-6">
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
function FileField({ name, label, error, required = true }: { name: string; label: string; error?: string | null; required?: boolean }) {
  const [picked, setPicked] = useState<{ name: string; url: string | null } | null>(null);
  const t = useT();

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
          <img src={picked.url} alt={`${t("Pratinjau", "Preview of")} ${label}`} className="h-24 w-full rounded-lg object-contain" />
        ) : (
          <span className="max-w-full truncate text-xs text-stone-500">{picked?.name ?? t("Ketuk untuk memotret atau memilih file", "Tap to take a photo or choose a file")}</span>
        )}
        {picked && <span className="text-xs font-semibold text-emerald-800 underline underline-offset-2">{t("Ganti foto", "Change photo")}</span>}
        <input
          id={name}
          type="file"
          name={name}
          required={required}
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
