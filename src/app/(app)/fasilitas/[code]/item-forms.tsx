"use client";

import { useAsk } from "@/components/popup";
import { Select } from "@/components/select";
import { useLang, useT } from "@/components/lang-provider";
import { Popup, popupYes } from "@/components/popup";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { keepOnError } from "@/lib/submit";
import { DateInput, Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { CONDITIONS, conditionLabel, CONDITION_TONE, type Condition } from "@/lib/facilities";
import { addItem, checkAll, deleteItem, recordEvent, saveBuildingMeter, saveMeterNumber, savePhoto, setCondition, setQuantity, type FacilityState } from "../actions";
import { Camera, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { FacilityArt, FacilityPhoto, facilityPhoto } from "@/components/facility-art";

const initial: FacilityState = { error: null };
const primary =
  "key key-teal key-small min-h-11 rounded-lg px-5 text-sm font-semibold";
const quiet =
  "key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold";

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
                // Good on its own row; the three problem states share the row below.
                (c === "tersedia" ? "col-span-3 " : "") +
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
// Every item, owner only. On an AC, "service" = an AC service (recorded as a repair).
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
          <Select id={`${p}-type`} name="event_type" defaultValue="perbaikan" className={inputClass}>
            <option value="perbaikan">{t("Perbaikan", "Repair")}</option>
            <option value="penggantian">{t("Penggantian (barang baru)", "Replacement (new item)")}</option>
            <option value="pembelian">{t("Pembelian pertama", "First purchase")}</option>
          </Select>
        </Field>
        )}
        <Field label={t("Tanggal", "Date")} htmlFor={`${p}-date`} error={errorFor(state, `${p}-date`)}>
          <DateInput id={`${p}-date`} name="event_date" required max={today} defaultValue={today} invalid={invalidProps(state, `${p}-date`)} />
        </Field>
        <Field label={t("Biaya (boleh 0)", "Cost (0 is fine)")} htmlFor={`${p}-cost`} error={errorFor(state, `${p}-cost`)}>
          <MoneyInput id={`${p}-cost`} name="cost" required={false} placeholder="0" invalid={invalidProps(state, `${p}-cost`)} />
        </Field>
        <Field label={t("Kondisi setelahnya", "Condition afterwards")} htmlFor={`${p}-after`}>
          <Select id={`${p}-after`} name="condition_after" defaultValue="tersedia" className={inputClass}>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {conditionLabel(c, lang)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t("Catatan (opsional)", "Notes (optional)")} htmlFor={`${p}-notes`}>
        <input id={`${p}-notes`} name="notes" maxLength={200} placeholder={service ? t("mis. cuci AC, isi freon", "e.g. cleaned, refilled freon") : t("mis. isi freon, ganti kran", "e.g. refilled freon, replaced tap")} className={inputClass} />
      </Field>
      <p className="text-xs text-stone-600">
        {t(
          "Biaya masuk ke pengeluaran di Laporan Keuangan. Jangan dicatat lagi di Biaya operasional.",
          "The cost goes into expenses in the Financial Report. Don't record it again in Operating costs.",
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
  const [ask, popup] = useAsk();
  const t = useT();
  return (
    <div className="space-y-1">
      <button type="button" disabled={pending} onClick={() => ask({ title: t(`Tandai ${itemIds.length} barang sudah dicek?`, `Mark ${itemIds.length} item${itemIds.length === 1 ? "" : "s"} as checked?`), body: t("Tanggal hari ini dicatat di semua barang kamar ini, dan tidak bisa dibatalkan.", "Today's date is noted on every item in this room. It can't be undone."), yes: t("Ya, sudah dicek", "Yes, checked"), danger: false, run: () => startTransition(() => action()) })} className={primary}>
        {pending ? t("Menyimpan…", "Saving…") : t("Tandai semua sudah dicek", "Mark all as checked")}
      </button>
      {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {popup}
    </div>
  );
}

// code null: from the Fasilitas page itself, so only for several rooms at once.
export function AddItem({ code, types, shared, rooms }: { code: string | null; types: { id: string; name: string; group: string }[]; shared: boolean; rooms: { all: number; occupied: number } }) {
  const [state, action, pending] = useActionState(addItem.bind(null, code), initial);
  const first = code !== null ? "one" : rooms.occupied ? "occupied" : "all";
  const t = useT();
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState<FacilityState | null>(null);
  const [custom, setCustom] = useState(false);
  const [own, setOwn] = useState("");
  const [where, setWhere] = useState<"one" | "occupied" | "all">(first);
  const [noting, setNoting] = useState(false);
  const closed = Boolean(state.ok) && state !== opened;
  if (!open || closed) {
    return (
      <div className="space-y-1">
        {closed && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
        <button type="button" onClick={() => { setOpen(true); setOpened(state); setCustom(false); setOwn(""); setWhere(first); setNoting(false); }} className={quiet + " text-emerald-800"}>
          + {code === null ? t("Tambah barang ke banyak kamar", "Add an item to several rooms") : t("Tambah barang", "Add item")}
        </button>
      </div>
    );
  }
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <div className="grid items-end gap-3 sm:grid-cols-2">
        {/* Writing your own takes the list's place, so the form stays small. */}
        {custom ? (
          <Field label={t("Nama barang", "Item name")} htmlFor="add-name" error={errorFor(state, "add-name")}>
            <span className="flex items-center gap-2">
              <input type="hidden" name="type_id" value="new" />
              {own.trim().length > 1 && (
                <span aria-hidden="true" className={"grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl text-emerald-800 ring-1 ring-stone-200 " + (facilityPhoto(own) ? "bg-photo" : "bg-tile")}>
                  {facilityPhoto(own) ? <FacilityPhoto name={own} className="h-full w-full object-cover" /> : <FacilityArt name={own} className="h-7 w-7" />}
                </span>
              )}
              <input id="add-name" name="type_name" autoFocus value={own} onChange={(e) => setOwn(e.target.value)} required minLength={2} maxLength={60} placeholder={t("contoh: Rak sepatu", "e.g. Shoe rack")} className={inputClass + " min-w-0 flex-1"} {...invalidProps(state, "add-name")} />
              <button type="button" onClick={() => setCustom(false)} aria-label={t("Pilih dari daftar", "Choose from the list")} title={t("Pilih dari daftar", "Choose from the list")} className={quiet + " shrink-0"}>
                {t("Daftar", "List")}
              </button>
            </span>
          </Field>
        ) : (
          <Field label={t("Barang", "Item")} htmlFor="add-type" error={errorFor(state, "add-type")}>
            <Select id="add-type" name="type_id" required defaultValue="" onChange={(e) => setCustom(e.target.value === "new")} className={inputClass}>
              <option value="" disabled>
                {t("Pilih…", "Choose…")}
              </option>
              <option value="new">{t("Lainnya… (tulis sendiri)", "Other… (type your own)")}</option>
              {[...new Set(types.map((ty) => ty.group))].map((group) => (
                <optgroup key={group} label={group}>
                  {types.filter((ty) => ty.group === group).map((ty) => <option key={ty.id} value={ty.id}>{ty.name}</option>)}
                </optgroup>
              ))}
            </Select>
          </Field>
        )}
        {shared ? (
          <Field label={t("Lokasi", "Location")} htmlFor="add-location" error={errorFor(state, "add-location")}>
            <input id="add-location" name="location" required maxLength={80} className={inputClass} {...invalidProps(state, "add-location")} />
          </Field>
        ) : (
          <fieldset className="flex flex-wrap gap-2 *:flex-1">
            <legend className="sr-only">{t("Tambahkan ke", "Add to")}</legend>
            {(
              [
                ...(code !== null ? [["one", t(`Kamar ${code} saja`, `Room ${code} only`)] as const] : []),
                ...(rooms.occupied ? [["occupied", t(`Kamar terisi (${rooms.occupied})`, `Occupied rooms (${rooms.occupied})`)] as const] : []),
                ["all", t(`Semua kamar (${rooms.all})`, `All rooms (${rooms.all})`)] as const,
              ]
            ).map(([value, label]) => (
              <label
                key={value}
                className="flex min-h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-white px-3 text-center text-sm font-semibold text-stone-700 ring-1 ring-stone-300 has-checked:bg-emerald-50 has-checked:text-emerald-900 has-checked:ring-2 has-checked:ring-emerald-700 has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
              >
                <input type="radio" name="where" value={value} checked={where === value} onChange={() => setWhere(value)} className="sr-only" />
                {label}
              </label>
            ))}
          </fieldset>
        )}
      </div>
      {!shared && where !== "one" && <p className="text-xs text-stone-600">{t("Kamar yang sudah punya barang ini dilewati.", "Rooms that already have this item are skipped.")}</p>}
      {noting && (
        <Field label={t("Catatan", "Notes")} htmlFor="add-notes">
          <input id="add-notes" name="notes" autoFocus maxLength={200} className={inputClass} />
        </Field>
      )}
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primary}>{pending ? t("Menyimpan…", "Saving…") : t("Tambah", "Add")}</button>
        <button type="button" onClick={() => setOpen(false)} className={quiet}>
          {t("Batal", "Cancel")}
        </button>
        {!noting && (
          <button type="button" onClick={() => setNoting(true)} className="key key-plain key-small ml-auto min-h-11 rounded-lg text-sm font-semibold px-3">
            + {t("Catatan", "Note")}
          </button>
        )}
      </div>
    </form>
  );
}

// Owner only. Asks first; when other rooms have the same item, offers both.
export function DeleteItem({ code, itemId, name, rooms, shared }: { code: string; itemId: string; name: string; rooms: number; shared: boolean }) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [everywhere, setEverywhere] = useState(false);
  const [busy, setBusy] = useState<"one" | "all" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(which: "one" | "all") {
    setBusy(which);
    setError(null);
    const res = await deleteItem(code, itemId, which === "all");
    setBusy(null);
    if (res.error) setError(res.error);
  }

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="key key-plain key-danger key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold px-3">
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {t("Hapus barang", "Delete item")}
      </button>
    );
  }
  const many = !shared && rooms > 1;
  return (
    <Popup title={t("Hapus barang?", "Delete this item?")} onClose={() => { setAsking(false); setEverywhere(false); }}>
      <p className="text-sm text-red-900">
        {everywhere ? t(`Hapus ${name} dari semua ${rooms} kamar? Tidak bisa dibatalkan.`, `Delete ${name} from all ${rooms} rooms? This can't be undone.`) : t(
          `Hapus ${name}? Foto dan riwayatnya ikut terhapus. Biaya yang sudah tercatat tetap ada di laporan. Tidak bisa dibatalkan.`,
          `Delete ${name}? Its photo and history go too. Costs already recorded stay in the reports. This can't be undone.`,
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy !== null} onClick={() => run(everywhere ? "all" : "one")} className={popupYes}>
          {busy ? t("Menghapus…", "Deleting…") : everywhere ? t(`Ya, dari ${rooms} kamar`, `Yes, from ${rooms} rooms`) : many ? t(`Kamar ${code} saja`, `Room ${code} only`) : t("Ya, hapus", "Yes, delete")}
        </button>
        {many && !everywhere && (
          <button type="button" disabled={busy !== null} onClick={() => setEverywhere(true)} className={quiet}>
            {t(`Semua kamar (${rooms})…`, `All rooms (${rooms})…`)}
          </button>
        )}
        <button
          type="button"
          data-safe
          onClick={() => {
            setAsking(false);
            setEverywhere(false);
          }}
          className={quiet}
        >
          {t("Tidak jadi", "Keep it")}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </Popup>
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
  children,
}: {
  code: string;
  itemId: string;
  name: string;
  label: string;
  photoUrl: string | null;
  children?: React.ReactNode; // what is known about the item, beside the picture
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
    <div className="flex items-stretch gap-3">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={pending}
        aria-label={src ? `${t("Ganti foto", "Change photo of")} ${label}` : `${t("Tambah foto", "Add photo of")} ${label}`}
        className={
          "group relative flex aspect-square w-28 shrink-0 self-start items-center justify-center overflow-hidden rounded-xl text-emerald-800 sm:aspect-[16/10] sm:w-40 " +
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
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={picked} />
      <div className="flex min-w-0 flex-1 flex-col items-start justify-between gap-2">
        <div className="space-y-0.5">{children}</div>
      <button type="button" onClick={() => input.current?.click()} disabled={pending} className="key key-plain key-small inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-semibold">
        <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
        {pending ? t("Mengunggah…", "Uploading…") : src ? t("Ganti foto", "Change photo") : t("Tambah foto", "Add photo")}
      </button>
      {state.error && <p role="alert" className="text-xs text-red-700">{state.error}</p>}
      </div>
    </div>
  );
}

// The room's prepaid electricity meter number, to top up tokens (e.g. in
// Shopee) when the meter starts beeping. Owners can edit it.
export function MeterNumber({
  code,
  number,
  canEdit,
  buildingMeterId,
  label,
}: {
  code: string;
  number: string | null;
  canEdit: boolean;
  // Set for a building meter (no room); label replaces the default caption.
  buildingMeterId?: string;
  label?: string;
}) {
  const [state, action, pending] = useActionState(
    buildingMeterId ? saveBuildingMeter.bind(null, buildingMeterId) : saveMeterNumber.bind(null, code),
    initial,
  );
  const [editing, setEditing] = useState(false);
  const [opened, setOpened] = useState<FacilityState | null>(null);
  const t = useT();
  const closed = Boolean(state.ok) && state !== opened;
  if (!editing || closed) {
    return (
      <div className="space-y-2 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
        <p className={label ? "text-sm font-semibold text-stone-800" : "text-xs text-stone-600"}>
          {label ?? t("Nomor meter / ID pelanggan token", "Meter number / token customer ID")}
        </p>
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
              className="key key-teal key-small inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold"
            />
          )}
          {canEdit && (
            <button type="button" onClick={() => { setEditing(true); setOpened(state); }} className={quiet + " inline-flex items-center gap-2"}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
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
      <Field label={label ?? t("Nomor meter / ID pelanggan token", "Meter number / token customer ID")} htmlFor={`meter-${buildingMeterId ?? code}`} error={errorFor(state, "meter")}>
        <input id={`meter-${buildingMeterId ?? code}`} name="meter" inputMode="numeric" autoComplete="off" defaultValue={number ?? ""} placeholder="14123456789"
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

// How many of this item the room has, e.g. 2 pillows. Minus stops at 1;
// to remove an item entirely, an owner deletes it.
export function QuantityStepper({ code, itemId, quantity, name }: { code: string; itemId: string; quantity: number; name: string }) {
  const t = useT();
  const [shown, setShown] = useState(quantity);
  const [saved, setSaved] = useState(quantity);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // A new value from the server (another device, or after saving) wins.
  if (saved !== quantity) {
    setSaved(quantity);
    setShown(quantity);
  }

  async function change(next: number) {
    if (next < 1 || next > 50 || pending) return;
    const before = shown;
    setShown(next);
    setPending(true);
    setError(null);
    const res = await setQuantity(code, itemId, next);
    setPending(false);
    if (res.error) {
      setShown(before);
      setError(res.error);
    }
  }

  const btn =
    "key key-plain key-small flex h-11 w-11 items-center justify-center rounded-xl";
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-stone-600">{t("Jumlah", "Quantity")}</span>
        <div className="flex items-center gap-1.5" role="group" aria-label={`${t("Jumlah", "Quantity of")} ${name}`}>
          <button type="button" className={btn} onClick={() => change(shown - 1)} disabled={shown <= 1 || pending} aria-label={t("Kurangi", "Decrease")}>
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <span aria-live="polite" className="min-w-8 text-center font-display text-lg font-semibold tabular-nums text-stone-900">
            {shown}
          </span>
          <button type="button" className={btn} onClick={() => change(shown + 1)} disabled={shown >= 50 || pending} aria-label={t("Tambah", "Increase")}>
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
