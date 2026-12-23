"use client";

import Link from "next/link";
import { useActionState, useMemo, useState, type ReactNode } from "react";
import { BedDouble, Building2, Check, Landmark, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { keepOnError } from "@/lib/submit";
import { defaultRoomCode, isRoomCode } from "@/lib/room-code";
import { saveBankStep, saveRooms, savePricesStep, type StepState } from "./wizard-actions";

const initial: StepState = { ok: false, error: null };

const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 font-semibold text-cream hover:bg-brand-hover disabled:opacity-60";
const secondaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-5 font-semibold text-stone-800 ring-1 ring-stone-300 hover:ring-stone-400";

export type FloorRooms = { floor: number; rooms: { id: string; code: string }[] };
type Draft = { key: number; code: string };
type NewFloor = { floor: number; drafts: Draft[] };

let keySeq = 1;
const nextKey = () => keySeq++;

// Highest "<floor>-<n>" number used on a floor, so suggestions continue after it.
function highestNo(floor: number, codes: string[]): number {
  let max = 0;
  for (const c of codes) {
    const m = c.match(/^(\d+)-(\d+)$/);
    if (m && Number(m[1]) === floor) max = Math.max(max, Number(m[2]));
  }
  return max;
}

// ---- Step 2: rooms by floor, drawn as a little building (top floor on top).
// Design: Figma "Setup wizard" page. Every room is a door tile; tap one to
// change its code (existing rooms too). A brand-new kos starts with floor 1
// and one room; a new floor starts with one room.
type Editing = { kind: "old"; id: string } | { kind: "new"; key: number } | null;

export function RoomsStep({ floors, kosName }: { floors: FloorRooms[]; kosName: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveRooms, initial);
  const hasRooms = floors.some((f) => f.rooms.length > 0);
  const [plan, setPlan] = useState<NewFloor[]>(() => (hasRooms ? [] : [{ floor: 1, drafts: [{ key: nextKey(), code: defaultRoomCode(1, 1) }] }]));
  const [renames, setRenames] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Editing>(null);

  // After a save the page re-renders with the saved rooms: clear the drafts.
  const [clearedFor, setClearedFor] = useState<number | undefined>(undefined);
  if (state.ok && state.savedAt && state.savedAt !== clearedFor) {
    setClearedFor(state.savedAt);
    setPlan([]);
    setRenames({});
    setEditing(null);
  }

  const allFloors = useMemo(() => {
    const nums = new Set([...floors.map((f) => f.floor), ...plan.map((p) => p.floor)]);
    return [...nums].sort((a, b) => b - a);
  }, [floors, plan]);

  const oldCode = (id: string, code: string) => renames[id] ?? code;
  const finalCodes = [...floors.flatMap((f) => f.rooms.map((r) => oldCode(r.id, r.code).trim())), ...plan.flatMap((p) => p.drafts.map((d) => d.code.trim()))];
  const counts = new Map<string, number>();
  for (const c of finalCodes) counts.set(c.toLowerCase(), (counts.get(c.toLowerCase()) ?? 0) + 1);
  const problem = (code: string) =>
    !isRoomCode(code.trim()) ? t("Pakai huruf, angka, strip", "Use letters, digits, dashes") : (counts.get(code.trim().toLowerCase()) ?? 0) > 1 ? t("Kode sudah dipakai", "Code already used") : null;

  const changed = floors.flatMap((f) => f.rooms).filter((r) => renames[r.id] != null && renames[r.id].trim() !== r.code);
  const newCount = plan.reduce((n, p) => n + p.drafts.length, 0);
  const dirty = newCount + changed.length > 0;
  const hasProblem = finalCodes.some((c) => problem(c));

  function addRoom(floor: number) {
    const key = nextKey();
    setPlan((prev) => {
      const list = prev.some((p) => p.floor === floor) ? prev : [...prev, { floor, drafts: [] }];
      return list.map((p) => {
        if (p.floor !== floor) return p;
        const used = [...(floors.find((f) => f.floor === floor)?.rooms.map((r) => oldCode(r.id, r.code)) ?? []), ...p.drafts.map((d) => d.code)];
        return { ...p, drafts: [...p.drafts, { key, code: defaultRoomCode(floor, highestNo(floor, used) + 1) }] };
      });
    });
  }
  function addFloor() {
    const top = allFloors.length ? Math.max(...allFloors) : 0;
    if (top >= 30) return;
    const floor = top + 1;
    setPlan((prev) => [...prev, { floor, drafts: [{ key: nextKey(), code: defaultRoomCode(floor, 1) }] }]);
  }
  const setDraft = (key: number, code: string) =>
    setPlan((prev) => prev.map((p) => ({ ...p, drafts: p.drafts.map((d) => (d.key === key ? { ...d, code } : d)) })));
  const removeDraft = (key: number) => {
    setEditing(null);
    setPlan((prev) => prev.map((p) => ({ ...p, drafts: p.drafts.filter((d) => d.key !== key) })).filter((p) => p.drafts.length || floors.some((f) => f.floor === p.floor)));
  };
  const removeFloor = (floor: number) => setPlan((prev) => prev.filter((p) => p.floor !== floor));

  const payloadNew = JSON.stringify(plan.flatMap((p) => p.drafts.map((d) => ({ floor: p.floor, code: d.code.trim() }))));
  const payloadRenames = JSON.stringify(changed.map((r) => ({ id: r.id, code: renames[r.id].trim() })));

  // The tile being edited: a wider card with the input, a counter and Done.
  function renderEditor(key: string | number, { value, onChange, onDone, onRemove, label }: { value: string; onChange: (v: string) => void; onDone: () => void; onRemove?: () => void; label: string }) {
    const err = problem(value);
    return (
      <span key={key} className={"inline-flex flex-col gap-1 rounded-2xl bg-white p-2 shadow-lg ring-2 motion-safe:animate-[kos-pop_250ms_cubic-bezier(.2,1.4,.4,1)_both] " + (err ? "ring-red-400" : "ring-gold-400")}>
        <span className="flex items-center gap-1.5">
          <input
            autoFocus
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\s/g, ""))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onDone();
              }
            }}
            maxLength={12}
            aria-label={label}
            aria-invalid={err ? true : undefined}
            className="h-10 w-28 rounded-lg bg-stone-100 px-2 font-display text-base font-bold tabular-nums text-stone-900 outline-none focus:ring-2 focus:ring-gold-300"
          />
          <button type="button" onClick={onDone} aria-label={t("Selesai", "Done")} className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand text-cream hover:bg-brand-hover">
            <Check className="h-4 w-4" aria-hidden="true" />
          </button>
          {onRemove && (
            <button type="button" onClick={onRemove} aria-label={t("Hapus kamar ini", "Remove this room")} className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-red-700">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </span>
        <span className={"px-0.5 text-[11px] " + (err ? "font-semibold text-red-700" : "text-stone-500")}>
          {err ?? t(`${value.length}/12 · huruf, angka, strip`, `${value.length}/12 · letters, digits, dashes`)}
        </span>
      </span>
    );
  }

  const door = "inline-flex h-[76px] w-[72px] flex-col items-center justify-center gap-0.5 rounded-2xl text-center transition-transform hover:-translate-y-0.5 active:translate-y-0";

  return (
    <div className="space-y-6">
      <form onSubmit={keepOnError(action)} className="space-y-5">
        <input type="hidden" name="rooms" value={payloadNew} />
        <input type="hidden" name="renames" value={payloadRenames} />

        <div className="mx-auto max-w-3xl">
          <div className="relative mx-auto h-[76px] w-[96%]" aria-hidden="true">
            <div className="absolute inset-0 bg-brand [clip-path:polygon(3%_100%,50%_0,97%_100%)]" />
            <p className="absolute inset-x-0 bottom-3 truncate px-[30%] text-center font-display text-sm font-bold text-cream">{kosName || "Kos"}</p>
          </div>

          <div className="space-y-2.5 rounded-md bg-gold-50/60 p-2.5 ring-1 ring-stone-200 sm:p-3">
            <button type="button" onClick={addFloor}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gold-300 bg-gold-50 font-display font-bold text-stone-800 hover:bg-gold-100">
              <Plus className="h-5 w-5 text-gold-600" aria-hidden="true" />
              {allFloors.length ? t("Tambah lantai di atas", "Add a floor on top") : t("Tambah lantai pertama", "Add the first floor")}
            </button>

            {allFloors.map((floor) => {
              const old = floors.find((f) => f.floor === floor)?.rooms ?? [];
              const drafts = plan.find((p) => p.floor === floor)?.drafts ?? [];
              const isNew = old.length === 0;
              return (
                <section key={floor} aria-label={t(`Lantai ${floor}`, `Floor ${floor}`)}
                  className={"rounded-2xl bg-white p-3 ring-1 motion-safe:animate-[kos-pop_350ms_cubic-bezier(.2,1.4,.4,1)_both] " + (isNew ? "ring-gold-300" : "ring-stone-200")}>
                  <div className="mb-2.5 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-2.5 py-1 font-display text-sm font-bold text-cream">
                      <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t(`Lantai ${floor}`, `Floor ${floor}`)}
                    </span>
                    <span className={"text-xs " + (drafts.length ? "font-semibold text-gold-700" : "text-stone-500")}>
                      {t(`${old.length + drafts.length} kamar`, `${old.length + drafts.length} rooms`)}
                      {drafts.length > 0 && ` · +${drafts.length} ${t("baru", "new")}`}
                    </span>
                    {isNew && allFloors.length > 1 && (
                      <button type="button" onClick={() => removeFloor(floor)} aria-label={t(`Hapus lantai ${floor}`, `Remove floor ${floor}`)}
                        className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-red-700">
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    {old.map((r) => {
                      const code = oldCode(r.id, r.code);
                      const isEditing = editing?.kind === "old" && editing.id === r.id;
                      const renamed = code.trim() !== r.code;
                      if (isEditing) {
                        return (
                          renderEditor(r.id, { value: code, label: t(`Kode kamar ${r.code}`, `Code for room ${r.code}`),
                            onChange: (v) => setRenames((prev) => ({ ...prev, [r.id]: v })), onDone: () => setEditing(null) })
                        );
                      }
                      return (
                        <button key={r.id} type="button" onClick={() => setEditing({ kind: "old", id: r.id })}
                          aria-label={t(`Ganti kode kamar ${code}`, `Change room ${code}'s code`)}
                          className={door + " " + (renamed ? "bg-gold-50 ring-2 ring-gold-400" : "bg-emerald-50 ring-1 ring-emerald-200") + (problem(code) ? " !ring-red-400" : "")}>
                          <BedDouble className={"h-[18px] w-[18px] " + (renamed ? "text-gold-600" : "text-emerald-800")} aria-hidden="true" />
                          <span className={"max-w-[64px] truncate font-display text-[15px] font-bold tabular-nums " + (renamed ? "text-stone-900" : "text-emerald-900")}>{code}</span>
                          {renamed ? (
                            <span className="text-[10px] font-semibold text-gold-700">{t(`dulu ${r.code}`, `was ${r.code}`)}</span>
                          ) : (
                            <Pencil className="h-3 w-3 text-emerald-800 opacity-50" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                    {drafts.map((d) => {
                      const isEditing = editing?.kind === "new" && editing.key === d.key;
                      if (isEditing) {
                        return (
                          renderEditor(d.key, { value: d.code, label: t("Kode kamar baru", "New room code"),
                            onChange: (v) => setDraft(d.key, v), onDone: () => setEditing(null), onRemove: () => removeDraft(d.key) })
                        );
                      }
                      return (
                        <button key={d.key} type="button" onClick={() => setEditing({ kind: "new", key: d.key })}
                          aria-label={t(`Ganti kode kamar baru ${d.code}`, `Change new room ${d.code}'s code`)}
                          className={door + " bg-gold-50 ring-2 motion-safe:animate-[kos-pop_300ms_cubic-bezier(.2,1.4,.4,1)_both] " + (problem(d.code) ? "ring-red-400" : "ring-gold-300")}>
                          <BedDouble className="h-[18px] w-[18px] text-gold-600" aria-hidden="true" />
                          <span className="max-w-[64px] truncate font-display text-[15px] font-bold tabular-nums text-stone-900">{d.code || "…"}</span>
                          <span className="text-[10px] font-semibold text-gold-700">{problem(d.code) ? "!" : t("baru", "new")}</span>
                        </button>
                      );
                    })}
                    <button type="button" onClick={() => addRoom(floor)} className={door + " border-2 border-dashed border-emerald-300 text-emerald-800 hover:bg-emerald-50"}>
                      <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
                      <span className="text-xs font-semibold">{t("Kamar", "Room")}</span>
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
          <div className="mx-auto h-2.5 w-[104%] -translate-x-[2%] rounded-full bg-emerald-700/80" aria-hidden="true" />
        </div>

        <p className="mx-auto max-w-md text-center text-xs text-stone-500">
          {hasRooms
            ? t(
                "Kode yang diganti ikut berubah di tagihan dan riwayat. Pesan WhatsApp yang sudah terkirim tetap memakai kode lama.",
                "A changed code also changes on bills and history. WhatsApp messages already sent keep the old code.",
              )
            : t("Kos baru mulai dari 1 lantai dan 1 kamar. Tambah lantai atau kamar sesuai kos Anda.", "A new kos starts with 1 floor and 1 room. Add floors or rooms to match your kos.")}
        </p>

        <FormError state={state} />
        {state.ok && state.added && !dirty && (
          <p role="status" className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {state.added}
          </p>
        )}

        {dirty && (
          <div className="sticky bottom-20 z-10 flex justify-center md:bottom-4">
            <button type="submit" disabled={pending || hasProblem} className={primaryBtn + " shadow-lg"}>
              {pending
                ? t("Menyimpan…", "Saving…")
                : [
                    newCount ? t(`${newCount} kamar baru`, `${newCount} new room${newCount === 1 ? "" : "s"}`) : "",
                    changed.length ? t(`${changed.length} kode`, `${changed.length} code${changed.length === 1 ? "" : "s"}`) : "",
                  ]
                    .filter(Boolean)
                    .join(" + ")
                    .replace(/^/, t("Simpan ", "Save "))}
            </button>
          </div>
        )}
      </form>

      <div className="flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-4">
        <Link href="/setup?step=1" className={secondaryBtn}>{t("Kembali", "Back")}</Link>
        <Link href="/setup?step=3" aria-disabled={dirty} className={primaryBtn + (dirty ? " pointer-events-none opacity-50" : "")}>
          {hasRooms ? t("Lanjut ke harga", "Continue to prices") : t("Lewati dulu", "Skip for now")}
        </Link>
      </div>
      {dirty && <p className="-mt-4 text-right text-xs text-stone-500">{t("Simpan dulu sebelum lanjut.", "Save first before continuing.")}</p>}
    </div>
  );
}

// ---- Step 3: rent per kos type, optional per-room prices, optional extras.
export type PriceValues = {
  occupants: ("putri" | "putra" | "pasutri")[];
  rateSingle: number | null;
  ratePutra: number | null;
  rateCouple: number | null;
  bookingDp: number | null;
  deposit: number | null;
  guestFee: number | null;
};
export type RoomPrice = { id: string; code: string; floor: number; single: number | null; putra: number | null; couple: number | null; reason: string | null };

const OCC_COL = { putri: "rate_single", putra: "rate_putra", pasutri: "rate_couple" } as const;

// Quick picks for why a room has its own price. The note is free text, max 80.
const REASONS: [string, string][] = [
  ["Lebih besar", "Bigger"],
  ["Lebih kecil", "Smaller"],
  ["Kamar mandi dalam", "Own bathroom"],
  ["Ada AC", "Has AC"],
  ["Ada jendela / balkon", "Window / balcony"],
  ["Dapur sendiri", "Own kitchenette"],
];

function ReasonPicker({ id, initial }: { id: string; initial: string | null }) {
  const t = useT();
  const [value, setValue] = useState(initial ?? "");
  const parts = value.split(",").map((x) => x.trim()).filter(Boolean);
  const toggle = (label: string) => {
    const next = parts.includes(label) ? parts.filter((x) => x !== label) : [...parts, label];
    setValue(next.join(", ").slice(0, 80));
  };
  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs font-semibold text-stone-700">{t("Kenapa harganya beda?", "Why a different price?")}</p>
      <div className="flex flex-wrap gap-1.5">
        {REASONS.map(([id_, en]) => {
          const on = parts.includes(id_);
          return (
            <button key={id_} type="button" onClick={() => toggle(id_)} aria-pressed={on}
              className={"min-h-9 rounded-full px-3 text-xs font-semibold ring-1 transition-colors " + (on ? "bg-brand text-cream ring-brand" : "bg-white text-stone-700 ring-stone-300 hover:ring-stone-400")}>
              {t(id_, en)}
            </button>
          );
        })}
      </div>
      <input name={`room:${id}:reason`} value={value} onChange={(e) => setValue(e.target.value.slice(0, 80))} maxLength={80}
        placeholder={t("Catatan lain, misalnya: dekat tangga", "Other note, e.g. next to the stairs")}
        aria-label={t("Catatan alasan harga", "Price reason note")} className={inputClass + " py-2 text-sm"} />
      <p className="text-right text-[11px] text-stone-500">{value.length}/80</p>
    </div>
  );
}

export function PricesStep({ values, rooms, extras }: { values: PriceValues; rooms: RoomPrice[]; extras: ReactNode }) {
  const t = useT();
  const [state, action, pending] = useActionState(savePricesStep, initial);
  const [custom, setCustom] = useState<Set<string>>(() => new Set(rooms.filter((r) => r.single != null || r.putra != null || r.couple != null).map((r) => r.id)));
  const occLabel = { putri: t("Putri", "Women"), putra: t("Putra", "Men"), pasutri: t("Pasutri", "Married couple") };
  const kosPrice = { putri: values.rateSingle, putra: values.ratePutra ?? values.rateSingle, pasutri: values.rateCouple };

  const money = (name: string, label: string, value: number | null, hint?: string) => (
    <div>
      <Field label={label} htmlFor={name} error={errorFor(state, name)}>
        <MoneyInput id={name} name={name} defaultValue={value} invalid={invalidProps(state, name)} />
      </Field>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  );
  const toggle = (id: string) => setCustom((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="space-y-6">
      <form id="prices-form" onSubmit={keepOnError(action)} className="space-y-6">
        <fieldset className="space-y-3">
          <legend className="font-semibold text-stone-900">{t("Sewa per bulan (harga umum)", "Rent per month (standard price)")}</legend>
          <p className="flex flex-wrap items-center gap-1.5 text-sm text-stone-600">
            {t("Sesuai jenis kos Anda:", "Based on your kos type:")}
            {values.occupants.map((o) => (
              <span key={o} className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900 ring-1 ring-emerald-200">{occLabel[o]}</span>
            ))}
            <Link href="/setup?step=1" className="text-xs font-semibold text-emerald-800 underline underline-offset-2">{t("ubah", "change")}</Link>
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            {values.occupants.map((o) => (
              <div key={o}>{money(OCC_COL[o], occLabel[o], kosPrice[o])}</div>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="font-semibold text-stone-900">{t("Biaya masuk dan tamu", "Move-in and guest fees")}</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            {money("booking_dp_amount", t("DP booking", "Booking down payment"), values.bookingDp, t("Masuk ke sewa bulan pertama.", "Goes toward month one's rent."))}
            {money("security_deposit_amount", "Deposit", values.deposit, t("Dikembalikan saat keluar. Isi 0 jika tidak ada.", "Returned at move-out. Enter 0 if none."))}
            {money("guest_fee_per_night", t("Tamu menginap / malam", "Overnight guest / night"), values.guestFee, t("Isi 0 jika gratis.", "Enter 0 if free."))}
          </div>
        </fieldset>

        {rooms.length > 0 && (
          <fieldset className="space-y-3">
            <legend className="font-semibold text-stone-900">{t("Kamar dengan harga beda", "Rooms with a different price")}</legend>
            <p className="text-sm text-stone-600">
              {t(
                "Misalnya kamar lebih besar atau kamar mandi dalam. Nyalakan kamarnya, lalu isi harganya. Kosongkan untuk ikut harga umum.",
                "For example a bigger room or one with its own bathroom. Switch the room on, then enter its price. Leave blank to use the standard price.",
              )}
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {rooms.map((r) => {
                const on = custom.has(r.id);
                const val = { putri: r.single, putra: r.putra, pasutri: r.couple };
                return (
                  <li key={r.id} className={"rounded-xl p-3 ring-1 transition-colors " + (on ? "bg-gold-50 ring-gold-300" : "bg-white ring-stone-200")}>
                    <input type="hidden" name="room_ids" value={r.id} />
                    <input type="hidden" name={`room:${r.id}:code`} value={r.code} />
                    <label className="flex min-h-11 cursor-pointer items-center gap-3">
                      <input type="checkbox" name={`room:${r.id}:custom`} checked={on} onChange={() => toggle(r.id)} className="peer sr-only" />
                      <span aria-hidden="true" className={"relative h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-emerald-600/30 " + (on ? "bg-emerald-600" : "bg-stone-300")}>
                        <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all " + (on ? "left-[1.375rem]" : "left-0.5")} />
                      </span>
                      <span className="font-semibold tabular-nums text-stone-900">{t("Kamar", "Room")} {r.code}</span>
                      <span className="text-xs text-stone-500">{on ? t("harga khusus", "special price") : t("harga umum", "standard price")}</span>
                    </label>
                    {on && (
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {values.occupants.map((o) => {
                          const name = `room:${r.id}:${OCC_COL[o]}`;
                          return (
                            <Field key={o} label={occLabel[o]} htmlFor={name} error={errorFor(state, name)}>
                              <MoneyInput id={name} name={name} required={false} defaultValue={val[o]}
                                placeholder={kosPrice[o] != null ? kosPrice[o]!.toLocaleString("id-ID") : undefined} invalid={invalidProps(state, name)} />
                            </Field>
                          );
                        })}
                      </div>
                    )}
                    {on && <ReasonPicker id={r.id} initial={r.reason} />}
                    {!on && r.reason && <p className="mt-1 text-xs text-stone-500">{r.reason}</p>}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}
        <FormError state={state} />
      </form>

      <details className="group rounded-2xl bg-stone-50 ring-1 ring-stone-200">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold text-stone-800">
          <Sparkles className="h-4 w-4 text-gold-600" aria-hidden="true" />
          {t("Opsional: diskon bayar di muka & denda telat", "Optional: pay-ahead discount & late fee")}
          <span className="ml-auto text-xs font-normal text-stone-500 group-open:hidden">{t("bisa nanti di Pengaturan", "can wait, it's in Settings")}</span>
        </summary>
        <div className="space-y-6 px-4 pb-4">{extras}</div>
      </details>

      <div className="flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-4">
        <Link href="/setup?step=2" className={secondaryBtn}>{t("Kembali", "Back")}</Link>
        <button type="submit" form="prices-form" disabled={pending} className={primaryBtn}>
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan & lanjut", "Save & continue")}
        </button>
      </div>
    </div>
  );
}

// ---- Step 4: the account tenants transfer to (shown in WhatsApp messages).
export function BankStep({ values, kosName }: { values: { bank: string; number: string; holder: string }; kosName: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveBankStep, initial);
  const [bank, setBank] = useState(values.bank);
  const [number, setNumber] = useState(values.number);
  const [holder, setHolder] = useState(values.holder);
  return (
    <form onSubmit={keepOnError(action)} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("Bank", "Bank")} htmlFor="bank_name" error={errorFor(state, "bank_name")}>
          <input id="bank_name" name="bank_name" value={bank} onChange={(e) => setBank(e.target.value)} placeholder="BCA" autoComplete="off"
            className={inputClass} {...invalidProps(state, "bank_name")} />
        </Field>
        <Field label={t("Nomor rekening", "Account number")} htmlFor="bank_account_number" error={errorFor(state, "bank_account_number")}>
          <input id="bank_account_number" name="bank_account_number" value={number} onChange={(e) => setNumber(e.target.value)} inputMode="numeric" autoComplete="off"
            className={inputClass + " tabular-nums"} {...invalidProps(state, "bank_account_number")} />
        </Field>
        <Field label={t("Atas nama", "Account holder")} htmlFor="bank_account_holder" error={errorFor(state, "bank_account_holder")}>
          <input id="bank_account_holder" name="bank_account_holder" value={holder} onChange={(e) => setHolder(e.target.value)} autoComplete="off"
            className={inputClass} {...invalidProps(state, "bank_account_holder")} />
        </Field>
      </div>

      {/* What a tenant sees in the WhatsApp reminder. */}
      <div>
        <p className="text-xs font-medium text-stone-600">{t("Contoh di pesan WhatsApp", "Example in the WhatsApp message")}</p>
        <div className="mt-1.5 max-w-md rounded-2xl rounded-tl-sm bg-emerald-50 p-3 text-sm text-stone-800 ring-1 ring-emerald-200">
          <p>{t("Halo, ini pengingat sewa kamar dari", "Hi, this is a rent reminder from")} {kosName || "Kos"}.</p>
          <p className="mt-1 flex items-center gap-1.5 font-semibold tabular-nums">
            <Landmark className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            {[bank || "Bank", number || "…"].join(" ")}
            {holder ? ` a.n. ${holder}` : ""}
          </p>
        </div>
      </div>

      <FormError state={state} />
      <div className="flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-4">
        <Link href="/setup?step=3" className={secondaryBtn}>{t("Kembali", "Back")}</Link>
        <button type="submit" disabled={pending} className={primaryBtn}>
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan & selesai", "Save & finish")}
        </button>
      </div>
    </form>
  );
}
