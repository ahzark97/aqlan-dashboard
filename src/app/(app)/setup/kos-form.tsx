"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useLang, useT } from "@/components/lang-provider";
import { Field, FormError, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { focusField, keepOnError } from "@/lib/submit";
import { parseCoords } from "@/lib/coords";
import { saveKosDetails, type KosState } from "./actions";
import { CategoryPopup } from "./category-popup";
import { KosCard, type KosCardData } from "./kos-card";

type KosType = "putri" | "putra" | "campur" | "pasutri";
type Category = "kos" | "kontrakan";

export type KosDefaults = {
  name: string;
  address: string;
  category: Category;
  locked: boolean; // saved once: kos or kontrakan stays
  types: KosType[];
  opening: string;
  coords: string;
  logoUrl: string | null;
};

const MAX_LOGO = 1024 * 1024;

export function KosForm({ defaults, today, finished = false }: { defaults: KosDefaults; today: string; finished?: boolean }) {
  const t = useT();
  const lang = useLang();
  const [serverState, formAction, pending] = useActionState(saveKosDetails, { error: null } as KosState);
  const [localState, setLocalState] = useState<KosState | null>(null);
  const state = localState ?? serverState;

  const [name, setName] = useState(defaults.name);
  const [address, setAddress] = useState(defaults.address);
  const [category, setCategory] = useState<Category>(defaults.category);
  // Asked once per choice: when picking the other one, or at the first save.
  const form = useRef<HTMLFormElement>(null);
  const [agreed, setAgreed] = useState<Category | null>(defaults.locked ? defaults.category : null);
  const [asking, setAsking] = useState<{ category: Category; save: boolean } | null>(null);
  const [types, setTypes] = useState<KosType[]>(defaults.types);
  const [opening, setOpening] = useState(defaults.opening);
  const [coordsText, setCoordsText] = useState(defaults.coords);
  const [logoUrl, setLogoUrl] = useState<string | null>(defaults.logoUrl);
  const [logoPicked, setLogoPicked] = useState(false);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [locating, setLocating] = useState(false);

  const coords = parseCoords(coordsText);

  useEffect(() => focusField(serverState.field), [serverState]);
  // Free the preview made from a picked file.
  useEffect(() => () => {
    if (logoPicked && logoUrl) URL.revokeObjectURL(logoUrl);
  }, [logoPicked, logoUrl]);

  function toggleType(v: KosType) {
    setTypes((cur) => (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]));
  }

  function locateMe() {
    if (!("geolocation" in navigator)) {
      setLocalState({ error: t("Browser ini tidak bisa membaca lokasi.", "This browser can't read your location."), field: "coords" });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoordsText(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`);
        setLocalState(null);
        setLocating(false);
      },
      () => {
        setLocalState({
          error: t("Lokasi tidak bisa dibaca. Izinkan akses lokasi, atau tempel koordinat dari Google Maps.", "Couldn't read your location. Allow location access, or paste coordinates from Google Maps."),
          field: "coords",
        });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  function check(data: FormData) {
    setLocalState(null);
    const fail = (error: string, field: string) => {
      setLocalState({ error, field });
      focusField(field);
      return null;
    };
    if (name.trim().length < 2) return fail(t("Isi nama kos.", "Enter the kos name."), "property_name");
    if (address.trim().length < 5) return fail(t("Isi alamat kos.", "Enter the kos address."), "property_address");
    if (category === "kos" && types.length === 0) return fail(t("Pilih minimal satu jenis kos.", "Choose at least one kos type."), "kos_types");
    if (coordsText.trim() && !coords)
      return fail(t("Koordinat tidak terbaca. Contoh: -6.1617, 106.8452", "Couldn't read the coordinates. Example: -6.1617, 106.8452"), "coords");
    const logo = data.get("logo");
    if (logo instanceof File && logo.size > MAX_LOGO) return fail(t("Ukuran logo maksimal 1 MB.", "The logo can be at most 1 MB."), "logo");
    if (agreed !== category) {
      setAsking({ category, save: true });
      return null;
    }
    return data;
  }

  const typeOptions: [KosType, string, string][] = [
    ["putri", t("Putri", "Women"), t("Penghuni perempuan", "Female tenants")],
    ["putra", t("Putra", "Men"), t("Penghuni laki-laki", "Male tenants")],
    ["campur", "Texas", t("Campur, perempuan dan laki-laki", "Mixed, women and men")],
    ["pasutri", t("Pasutri", "Married couples"), t("Pasangan suami istri", "Husband and wife")],
  ];

  const card: KosCardData = { name, address, category, types, opening, coords, logoUrl: removeLogo ? null : logoUrl };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <form ref={form} onSubmit={keepOnError(formAction, check)} noValidate className="order-2 space-y-7 lg:order-1">
        {finished && <input type="hidden" name="finished" value="1" />}
        <input type="hidden" name="remove_logo" value={removeLogo ? "1" : "0"} />

        {asking && (
          <CategoryPopup category={asking.category} onClose={() => setAsking(null)}
            onYes={() => {
              setAgreed(asking.category);
              setCategory(asking.category);
              if (asking.save) setTimeout(() => form.current?.requestSubmit()); // once "agreed" is in
            }} />
        )}
        {defaults.locked ? (
          <div>
            <input type="hidden" name="business_category" value={category} />
            <p className="text-sm font-medium text-stone-700">{t("Kategori usaha", "Business category")}</p>
            <p className="mt-1 text-stone-900"><b>{category === "kos" ? t("Kos", "Boarding house") : t("Kontrakan", "House rental")}</b> <span className="text-sm text-stone-600">{t("(tidak bisa diubah)", "(can't be changed)")}</span></p>
          </div>
        ) : <fieldset>
          <legend className="text-sm font-medium text-stone-700">{t("Kategori usaha", "Business category")}</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(
              [
                ["kos", t("Kos", "Boarding house"), t("Sewa per kamar", "Rented by the room")],
                ["kontrakan", t("Kontrakan", "House rental"), t("Sewa rumah utuh", "Whole house rented")],
              ] as const
            ).map(([v, l, h]) => (
              <label key={v} className="flex min-h-11 cursor-pointer gap-3 rounded-xl p-3 ring-1 ring-stone-200 transition has-checked:bg-emerald-50 has-checked:ring-2 has-checked:ring-emerald-600">
                <input id={v === "kos" ? "business_category" : undefined} type="radio" name="business_category" value={v} checked={category === v}
                  onChange={() => (agreed === v ? setCategory(v) : setAsking({ category: v, save: false }))} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
                <span>
                  <span className="block text-sm font-semibold text-stone-900">{l}</span>
                  <span className="block text-xs text-stone-600">{h}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>}

        <Field label={category === "kos" ? t("Nama kos", "Kos name") : t("Nama kontrakan", "Rental name")} htmlFor="property_name" error={errorFor(state, "property_name")}>
          <input id="property_name" name="property_name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="organization"
            placeholder={t("Contoh: Kost Melati Kemayoran", "e.g. Kost Melati Kemayoran")} className={inputClass} {...invalidProps(state, "property_name")} />
        </Field>

        {category === "kos" && <fieldset aria-describedby={errorFor(state, "kos_types") ? "kos_types-error" : undefined}>
          <legend className="text-sm font-medium text-stone-700">
            {t("Siapa yang boleh menyewa?", "Who can rent?")} <span className="font-normal text-stone-500">{t("Boleh pilih lebih dari satu.", "Pick as many as apply.")}</span>
          </legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {typeOptions.map(([v, l, h], i) => (
              <label key={v}
                className="flex min-h-11 cursor-pointer flex-col gap-1 rounded-xl p-3 ring-1 ring-stone-200 transition has-checked:-translate-y-0.5 has-checked:bg-emerald-50 has-checked:ring-2 has-checked:ring-emerald-600">
                <span className="flex items-center gap-2">
                  <input id={i === 0 ? "kos_types" : undefined} type="checkbox" name="kos_types" value={v} checked={types.includes(v)} onChange={() => toggleType(v)}
                    className="h-5 w-5 shrink-0 accent-emerald-700" />
                  <span className="text-sm font-semibold text-stone-900">{l}</span>
                </span>
                <span className="text-xs text-stone-600">{h}</span>
              </label>
            ))}
          </div>
          {errorFor(state, "kos_types") && <p id="kos_types-error" className="mt-1.5 text-sm font-medium text-red-700">{errorFor(state, "kos_types")}</p>}
          {types.includes("pasutri") && (
            <p className="mt-3 rounded-xl bg-gold-50 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-100">
              {t(
                "Pasutri diterima. Dokumen yang wajib untuk pasutri (awalnya KTP suami, KTP istri, dan buku nikah atau KK) bisa diubah di Pengaturan, bagian Dokumen penghuni.",
                "Couples accepted. The documents couples must bring (by default both KTPs and the marriage book or KK) can be changed in Settings, under Tenant documents.",
              )}
            </p>
          )}
        </fieldset>}
        {category === "kontrakan" && (
          <p className="rounded-xl bg-gold-50 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-100">
            {t("Tiap rumah punya satu harga dan satu penyewa. Sewanya bisa per bulan, 3 bulan, 6 bulan, atau per tahun; diatur di bagian harga.", "Each house has one price and one tenant. Rent can be per month, 3 months, 6 months or a year; you set it with the prices.")}
          </p>
        )}

        <Field label={t("Alamat", "Address")} htmlFor="property_address" error={errorFor(state, "property_address")}>
          <textarea id="property_address" name="property_address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} rows={3}
            autoComplete="street-address" placeholder={t("Jalan, nomor, RT/RW, kelurahan, kota", "Street, number, RT/RW, district, city")}
            className={inputClass} {...invalidProps(state, "property_address")} />
        </Field>

        <Field label={t("Titik lokasi di peta (opsional)", "Map location (optional)")} htmlFor="coords" error={errorFor(state, "coords")}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input id="coords" name="coords" value={coordsText} onChange={(e) => setCoordsText(e.target.value)} inputMode="decimal" autoComplete="off"
              placeholder="-6.1617, 106.8452" className={inputClass} {...invalidProps(state, "coords")} />
            <button type="button" onClick={locateMe} disabled={locating}
              className="key key-plain key-small inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
              {locating ? t("Mencari…", "Locating…") : t("Pakai lokasi saya", "Use my location")}
            </button>
          </div>
          {coords ? (
            <p className="text-xs text-stone-500">{t(`Terbaca: ${coords.lat}, ${coords.lng}`, `Read as: ${coords.lat}, ${coords.lng}`)}</p>
          ) : (
            <div className="rounded-xl bg-stone-50 px-3.5 py-3 text-xs text-stone-600 ring-1 ring-stone-200">
              <p className="font-semibold text-stone-800">{t("Cara salin koordinat dari Google Maps", "How to copy coordinates from Google Maps")}</p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>
                  {t(
                    "Di komputer: klik kanan tepat di lokasi kos, lalu klik angka koordinat paling atas di menu. Angkanya langsung tersalin.",
                    "On a computer: right-click exactly on the kos, then click the coordinates at the top of the menu. They're copied straight away.",
                  )}
                </li>
                <li>
                  {t(
                    "Di HP: tekan lama lokasi kos sampai muncul pin merah, lalu salin angka di kolom pencarian.",
                    "On a phone: press and hold on the kos until a red pin appears, then copy the numbers in the search box.",
                  )}
                </li>
                <li>{t("Tempel di kolom di atas. Contoh: -6.1617, 106.8452", "Paste into the field above. Example: -6.1617, 106.8452")}</li>
              </ol>
            </div>
          )}
        </Field>

        <Field label={t("Tanggal mulai beroperasi (opsional)", "Opening date (optional)")} htmlFor="opening_date" error={errorFor(state, "opening_date")}>
          <input id="opening_date" name="opening_date" type="date" value={opening} onChange={(e) => setOpening(e.target.value)} min="1950-01-01" max="2100-12-31"
            className={inputClass} {...invalidProps(state, "opening_date")} />
        </Field>

        <Field label={t("Logo (opsional)", "Logo (optional)")} htmlFor="logo" error={errorFor(state, "logo")}>
          <div className="flex flex-wrap items-center gap-3">
            <input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (logoPicked && logoUrl) URL.revokeObjectURL(logoUrl);
                setLogoPicked(Boolean(f));
                setLogoUrl(f ? URL.createObjectURL(f) : defaults.logoUrl);
                setRemoveLogo(false);
              }}
              className="block w-full min-w-0 text-sm text-stone-700 file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-stone-100 file:px-4 file:font-semibold file:text-stone-800 hover:file:bg-stone-200"
              {...invalidProps(state, "logo")} />
            {defaults.logoUrl && !logoPicked && (
              <label className="inline-flex min-h-11 items-center gap-2 text-sm text-stone-700">
                <input type="checkbox" checked={removeLogo} onChange={(e) => setRemoveLogo(e.target.checked)} className="h-5 w-5 accent-red-600" />
                {t("Hapus logo", "Remove logo")}
              </label>
            )}
          </div>
          <p className="text-xs text-stone-500">{t("JPG, PNG, atau WebP, maksimal 1 MB. Bentuk persegi paling pas.", "JPG, PNG or WebP, up to 1 MB. Square works best.")}</p>
        </Field>

        <FormError state={state} />
        <button type="submit" disabled={pending}
          className="key key-teal inline-flex min-h-12 w-full items-center justify-center rounded-xl px-6 font-semibold sm:w-auto">
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan kartu kos", "Save the kos card")}
        </button>
      </form>

      <aside className="order-1 lg:sticky lg:top-6 lg:order-2" aria-label={t("Pratinjau kartu kos", "Kos card preview")}>
        <p className="mb-2 text-xs font-semibold text-stone-500">{t("Pratinjau, berubah saat Anda mengetik", "Preview, changes as you type")}</p>
        <KosCard data={card} lang={lang} today={today} />
      </aside>
    </div>
  );
}
