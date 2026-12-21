"use client";

import { useLang, useT } from "@/components/lang-provider";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { keepOnError } from "@/lib/submit";
import { DateInput, Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { CONDITIONS, conditionLabel, CONDITION_TONE, type Condition } from "@/lib/facilities";
import { addItem, checkAll, recordEvent, saveMeterNumber, savePhoto, setCondition, type FacilityState } from "../actions";
import { CopyButton } from "@/components/copy-button";
import { FacilityArt, FacilityPhoto, facilityPhoto } from "@/components/facility-art";

const initial: FacilityState = { error: null };
const primary =
  "min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60";
const quiet =
  "min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50 disabled:opacity-60";

// Tap a condition to record a check with that result.
export function ConditionPicker({ code, itemId, current, name }: { code: string; itemId: string; current: Condition; name: string }) {
  const [state, action, pending] = useActionState(setCondition.bind(null, code, itemId), initial);
  const [chosen, setChosen] = useState<Condition | null>(null);
  const shown = pending && chosen ? chosen : current;
  const t = useT();
  const lang = useLang();

  function pick(c: Condition) {
    setChosen(c);
    const fd = new FormData();
    fd.set("condition", c);
    startTransition(() => action(fd));
  }

  return (
    <div className="space-y-1">
      <div role="radiogroup" aria-label={`${t("Kondisi", "Condition of")} ${name}`} className="grid grid-cols-3 gap-1.5">
        {CONDITIONS.map((c) => {
          const on = shown === c;
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={pending}
              onClick={() => (on ? undefined : pick(c))}
              className={
                "min-h-11 rounded-xl px-2 text-sm font-semibold leading-tight transition-colors disabled:opacity-70 " +
                (on ? CONDITION_TONE[c].chip : "bg-white text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50")
              }
            >
              {conditionLabel(c, lang)}
            </button>
          );
        })}
      </div>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    </div>
  );
}

// Repair / replacement / purchase with cost.
// Used only for the AC now: "service" = an AC service (recorded as a repair).
export function EventForm({ code, itemId, today, service = false }: { code: string; itemId: string; today: string; service?: boolean }) {
  const [state, action, pending] = useActionState(recordEvent.bind(null, code, itemId), initial);
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState<FacilityState | null>(null);
  const p = `ev-${itemId.slice(0, 8)}`;
  const closed = Boolean(state.ok) && state !== opened;
  const t = useT();
  const lang = useLang();

  if (!open || closed) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => { setOpen(true); setOpened(state); }} className={quiet}>
          {service ? t("Catat servis AC", "Record AC service") : t("Catat perbaikan / ganti", "Record repair / replacement")}
        </button>
        {closed && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
      </div>
    );
  }
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
      <div className="grid gap-3 sm:grid-cols-2">
        {service ? (
          <input type="hidden" name="event_type" value="perbaikan" />
        ) : (
        <Field label={t("Jenis", "Type")} htmlFor={`${p}-type`} error={errorFor(state, `${p}-type`)}>
          <select id={`${p}-type`} name="event_type" defaultValue="perbaikan" className={inputClass}>
            <option value="perbaikan">{t("Perbaikan", "Repair")}</option>
            <option value="penggantian">{t("Penggantian (barang baru)", "Replacement (new item)")}</option>
            <option value="pembelian">{t("Pembelian pertama", "First purchase")}</option>
          </select>
        </Field>
        )}
        <Field label={t("Tanggal", "Date")} htmlFor={`${p}-date`} error={errorFor(state, `${p}-date`)}>
          <DateInput id={`${p}-date`} name="event_date" required max={today} defaultValue={today} invalid={invalidProps(state, `${p}-date`)} />
        </Field>
        <Field label={t("Biaya (boleh 0)", "Cost (0 is fine)")} htmlFor={`${p}-cost`} error={errorFor(state, `${p}-cost`)}>
          <MoneyInput id={`${p}-cost`} name="cost" required={false} placeholder="0" invalid={invalidProps(state, `${p}-cost`)} />
        </Field>
        <Field label={t("Kondisi setelahnya", "Condition afterwards")} htmlFor={`${p}-after`}>
          <select id={`${p}-after`} name="condition_after" defaultValue="tersedia" className={inputClass}>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {conditionLabel(c, lang)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label={t("Catatan (opsional)", "Notes (optional)")} htmlFor={`${p}-notes`}>
        <input id={`${p}-notes`} name="notes" maxLength={200} placeholder={service ? t("mis. cuci AC, isi freon", "e.g. cleaned, refilled freon") : t("mis. isi freon, ganti kran", "e.g. refilled freon, replaced tap")} className={inputClass} />
      </Field>
      <p className="text-xs text-stone-600">
        {t(
          "Biaya masuk ke pengeluaran di Laporan Keuangan. Jangan dicatat lagi di Bill Bulanan.",
          "The cost goes into expenses in the Financial Report. Don't record it again in Monthly Bills.",
        )}
      </p>
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primary}>{pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}</button>
        <button type="button" onClick={() => setOpen(false)} className={quiet}>
          {t("Batal", "Cancel")}
        </button>
      </div>
    </form>
  );
}

export function CheckAll({ code, itemIds }: { code: string; itemIds: string[] }) {
  const [state, action, pending] = useActionState(checkAll.bind(null, code, itemIds), initial);
  const t = useT();
  return (
    <div className="space-y-1">
      <button type="button" disabled={pending} onClick={() => startTransition(() => action())} className={primary}>
        {pending ? t("Menyimpan…", "Saving…") : t("Tandai semua sudah dicek", "Mark all as checked")}
      </button>
      {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    </div>
  );
}

export function AddItem({ code, types, shared }: { code: string; types: { id: string; name: string }[]; shared: boolean }) {
  const [state, action, pending] = useActionState(addItem.bind(null, code), initial);
  const t = useT();
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState<FacilityState | null>(null);
  const closed = Boolean(state.ok) && state !== opened;
  if (!open || closed) {
    return (
      <div className="space-y-1">
        {closed && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
        <button type="button" onClick={() => { setOpen(true); setOpened(state); }} className={quiet + " text-emerald-800"}>
          + {t("Tambah barang", "Add item")}
        </button>
      </div>
    );
  }
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Jenis barang", "Item type")} htmlFor="add-type" error={errorFor(state, "add-type")}>
          <select id="add-type" name="type_id" required defaultValue="" className={inputClass}>
            <option value="" disabled>
              {t("Pilih…", "Choose…")}
            </option>
            {types.map((ty) => (
              <option key={ty.id} value={ty.id}>
                {ty.name}
              </option>
            ))}
          </select>
        </Field>
        {shared && (
          <Field label={t("Lokasi", "Location")} htmlFor="add-location" error={errorFor(state, "add-location")}>
            <input id="add-location" name="location" required maxLength={80} className={inputClass} {...invalidProps(state, "add-location")} />
          </Field>
        )}
        <Field label={t("Catatan (opsional)", "Notes (optional)")} htmlFor="add-notes">
          <input id="add-notes" name="notes" maxLength={200} className={inputClass} />
        </Field>
      </div>
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primary}>{pending ? t("Menyimpan…", "Saving…") : t("Tambah", "Add")}</button>
        <button type="button" onClick={() => setOpen(false)} className={quiet}>
          {t("Batal", "Cancel")}
        </button>
      </div>
    </form>
  );
}

// The item's picture: its photo if one was taken, otherwise the drawing.
// Tapping it opens the camera or gallery; the photo saves right away.
// name picks the drawing (Indonesian type name); label is what people read.
export function ItemPhoto({
  code,
  itemId,
  name,
  label,
  photoUrl,
}: {
  code: string;
  itemId: string;
  name: string;
  label: string;
  photoUrl: string | null;
}) {
  const [state, action, pending] = useActionState(savePhoto.bind(null, code, itemId), initial);
  const [local, setLocal] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const t = useT();
  useEffect(() => () => {
    if (local) URL.revokeObjectURL(local);
  }, [local]);

  function picked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocal(URL.createObjectURL(file));
    const fd = new FormData();
    fd.set("photo", file);
    startTransition(() => action(fd));
    e.target.value = "";
  }

  const src = state.error ? photoUrl : local ?? photoUrl;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={pending}
        aria-label={src ? `${t("Ganti foto", "Change photo of")} ${label}` : `${t("Tambah foto", "Add photo of")} ${label}`}
        className={
          "group relative flex aspect-square w-full items-center justify-center overflow-hidden text-emerald-800 sm:aspect-[16/10] " +
          (!src && facilityPhoto(name) ? "bg-photo" : "bg-tile")
        }
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed URL / local preview
          <img src={src} alt={`${t("Foto", "Photo of")} ${label}`} className="h-full w-full object-cover" />
        ) : facilityPhoto(name) ? (
          <FacilityPhoto name={name} className="h-full w-auto object-contain transition-transform duration-200 group-hover:scale-105" />
        ) : (
          <FacilityArt name={name} className="h-[72%] w-auto transition-transform duration-200 group-hover:scale-105" />
        )}
        <span className="absolute right-1.5 top-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white/95 px-2 text-xs font-semibold text-emerald-800 shadow-sm ring-1 ring-stone-200 sm:right-3 sm:top-3 sm:min-h-9 sm:px-3">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
          <span className="sr-only sm:not-sr-only">
            {pending ? t("Mengunggah…", "Uploading…") : src ? t("Ganti foto", "Change photo") : t("Tambah foto", "Add photo")}
          </span>
        </span>
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={picked} />
      {state.error && <p role="alert" className="px-4 pt-2 text-xs text-red-700">{state.error}</p>}
    </div>
  );
}

// The room's prepaid electricity meter number, to top up tokens (e.g. in
// Shopee) when the meter starts beeping. Owners can edit it.
export function MeterNumber({ code, number, canEdit }: { code: string; number: string | null; canEdit: boolean }) {
  const [state, action, pending] = useActionState(saveMeterNumber.bind(null, code), initial);
  const [editing, setEditing] = useState(false);
  const [opened, setOpened] = useState<FacilityState | null>(null);
  const t = useT();
  const closed = Boolean(state.ok) && state !== opened;
  if (!editing || closed) {
    return (
      <div className="space-y-2 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
        <p className="text-xs text-stone-600">{t("Nomor meter / ID pelanggan token", "Meter number / token customer ID")}</p>
        {number ? (
          <p className="font-display text-xl font-semibold tracking-wider tabular-nums text-stone-900">{number.replace(/(\d{4})(?=\d)/g, "$1 ")}</p>
        ) : (
          <p className="text-sm text-stone-600">{t("Belum diisi.", "Not filled in yet.")}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {number && (
            <CopyButton
              text={number}
              label={t("Salin nomor", "Copy number")}
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover"
            />
          )}
          {canEdit && (
            <button type="button" onClick={() => { setEditing(true); setOpened(state); }} className={quiet}>
              {number ? t("Ubah", "Edit") : t("Isi nomor", "Add number")}
            </button>
          )}
        </div>
        {closed && state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
      </div>
    );
  }
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
      <Field label={t("Nomor meter / ID pelanggan token", "Meter number / token customer ID")} htmlFor={`meter-${code}`} error={errorFor(state, "meter")}>
        <input id={`meter-${code}`} name="meter" inputMode="numeric" autoComplete="off" defaultValue={number ?? ""} placeholder="14123456789"
          className={inputClass} {...invalidProps(state, "meter")} />
      </Field>
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primary}>{pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}</button>
        <button type="button" onClick={() => setEditing(false)} className={quiet}>{t("Batal", "Cancel")}</button>
      </div>
    </form>
  );
}
