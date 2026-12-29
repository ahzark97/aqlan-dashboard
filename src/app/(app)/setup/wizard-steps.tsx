"use client";

import { TermField } from "@/components/term-field";
import Link from "next/link";
import { useActionState, useMemo, useState, useTransition, type ReactNode } from "react";
import { useDraft } from "@/lib/start-draft";
import { Check, ChevronDown, Landmark, MessageCircleQuestionMark, Minus, Plus, Sparkles, Trash2 } from "lucide-react";
import { useHouse, useT } from "@/components/lang-provider";
import { Popup, popupNo, popupYes } from "@/components/popup";
import { Door, Roof, Sky, Street, StreetSign, StreetTrees } from "@/components/house";
import { Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { keepOnError } from "@/lib/submit";
import { blockLetter, isRoomCode, nextCode } from "@/lib/room-code";
import { deleteRoom, saveBankStep, saveRooms, savePricesStep, type StepState } from "./wizard-actions";

const initial: StepState = { ok: false, error: null };

const primaryBtn =
  "key key-teal key-small inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 font-semibold";
const secondaryBtn =
  "key key-plain key-small inline-flex min-h-11 items-center justify-center rounded-xl px-5 font-semibold";

export type FloorRooms = { floor: number; rooms: { id: string; code: string; inUse: boolean }[] };
type Draft = { key: number; code: string };
type NewFloor = { floor: number; drafts: Draft[] };

let keySeq = 1;
const nextKey = () => keySeq++;

// ---- Step 2: rooms by floor, drawn as the front of the kos (top floor on
// top). Every room is a door; tap one to change its code or delete it. A brand-new kos starts with floor 1
// and one room; a new floor starts with one room.
// A kontrakan is a street instead: rows of houses ("Blok A"), stored as floors.
// It starts with one row of three.
type Editing = { kind: "old"; id: string; confirm?: boolean } | { kind: "new"; key: number } | null;

// The rooms counted in the free calculator, if any, are the first draft.
export function RoomsStep(props: { floors: FloorRooms[]; kosName: string; finished?: boolean }) {
  const counted = Math.min(30, useDraft().rooms ?? 0);
  return <Rooms key={counted} {...props} counted={counted} />;
}

function Rooms({ floors, kosName, finished = false, counted }: { floors: FloorRooms[]; kosName: string; finished?: boolean; counted: number }) {
  const t = useT();
  const house = useHouse();
  const rowName = (n: number) => (house ? t(`Blok ${blockLetter(n)}`, `Block ${blockLetter(n)}`) : t(`Lantai ${n}`, `Floor ${n}`));
  const starter = (floor: number, n = 1): NewFloor => ({ floor, drafts: Array.from({ length: n }).reduce<Draft[]>((list) => [...list, { key: nextKey(), code: nextCode(floor, list.map((d) => d.code), house) }], []) });
  const [state, action, pending] = useActionState(saveRooms, initial);
  const hasRooms = floors.some((f) => f.rooms.length > 0);
  const [plan, setPlan] = useState<NewFloor[]>(() => (hasRooms ? [] : [starter(1, counted || (house ? 3 : 1))]));
  const [renames, setRenames] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, startDelete] = useTransition();
  const [deleted, setDeleted] = useState<{ code: string; error: string | null } | null>(null);
  const removeSaved = (id: string, code: string) =>
    startDelete(async () => {
      const res = await deleteRoom(id);
      setDeleted({ code, error: res.error });
      if (!res.ok) return;
      setEditing(null);
      setRenames((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== id)));
    });

  // After a save the page re-renders with the saved rooms: clear the drafts.
  const [clearedFor, setClearedFor] = useState<number | undefined>(undefined);
  if (state.ok && state.savedAt && state.savedAt !== clearedFor) {
    setClearedFor(state.savedAt);
    setPlan([]);
    setRenames({});
    setEditing(null);
    setDeleted(null);
  }

  const allFloors = useMemo(() => {
    const nums = new Set([...floors.map((f) => f.floor), ...plan.map((p) => p.floor)]);
    return [...nums].sort((a, b) => (house ? a - b : b - a));
  }, [floors, plan, house]);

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
        return { ...p, drafts: [...p.drafts, { key, code: nextCode(floor, used, house) }] };
      });
    });
  }
  function addFloor() {
    const top = allFloors.length ? Math.max(...allFloors) : 0;
    if (top >= 30) return;
    setPlan((prev) => [...prev, starter(top + 1)]);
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
          <button type="button" onClick={onDone} aria-label={t("Selesai", "Done")} className="key key-teal key-small inline-flex h-10 w-10 items-center justify-center rounded-lg">
            <Check className="h-4 w-4" aria-hidden="true" />
          </button>
          {onRemove && (
            <button type="button" onClick={onRemove} aria-label={t("Hapus kamar ini", "Delete this room")} className="key key-plain key-danger key-small inline-flex h-10 w-10 items-center justify-center rounded-lg">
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

  return (
    <div className="space-y-6">
      <form onSubmit={keepOnError(action)} className="space-y-5">
        <input type="hidden" name="rooms" value={payloadNew} />
        <input type="hidden" name="renames" value={payloadRenames} />

        <Sky>
          <div className="relative mx-auto w-[94%] max-w-3xl pt-4">
            <button type="button" onClick={addFloor}
              className="key key-gold key-small relative mx-auto flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {house ? t("Tambah blok", "Add a block") : allFloors.length ? t("Tambah lantai", "Add a floor") : t("Tambah lantai pertama", "Add the first floor")}
            </button>

            {/* A new floor pushes the roof up, so the roof hops. */}
            <div key={allFloors.length} className="mt-2 motion-safe:animate-[house-hop_450ms_cubic-bezier(.2,1.4,.4,1)]">
              {house ? (
                <p className="mx-auto mt-3 w-fit max-w-full rounded-xl border-2 border-map-ridge bg-map-facade px-4 py-1.5 text-center shadow-md">
                  <span className="block truncate font-display text-sm font-bold leading-tight text-stone-900 sm:text-base">{kosName || t("Kontrakan", "Rental")}</span>
                  <span className="block text-xs leading-tight text-stone-600">{t(`${allFloors.length} blok, ${finalCodes.length} rumah`, `${allFloors.length} block${allFloors.length === 1 ? "" : "s"}, ${finalCodes.length} house${finalCodes.length === 1 ? "" : "s"}`)}</span>
                </p>
              ) : <Roof
                sign={kosName || "Kos"}
                note={t(`${allFloors.length} lantai, ${finalCodes.length} kamar`, `${allFloors.length} floor${allFloors.length === 1 ? "" : "s"}, ${finalCodes.length} room${finalCodes.length === 1 ? "" : "s"}`)}
              />}
            </div>

            <div className={house ? "" : "house-wall mx-[3%] border-x-2 border-map-facade-edge bg-map-facade"}>
              {allFloors.map((floor, i) => {
                const old = floors.find((f) => f.floor === floor)?.rooms ?? [];
                const drafts = plan.find((p) => p.floor === floor)?.drafts ?? [];
                const isNew = old.length === 0;
                const total = old.length + drafts.length;
                const ground = i === allFloors.length - 1;
                const editOld = editing?.kind === "old" ? old.find((r) => r.id === editing.id) : undefined;
                const editNew = editing?.kind === "new" ? drafts.find((d) => d.key === editing.key) : undefined;
                const last = drafts[drafts.length - 1];
                const canRemove = Boolean(last) && total > 1;
                // With nothing new to take away, minus asks to delete the last
                // saved room that isn't in use.
                const free = last ? undefined : old.findLast((r) => !r.inUse);
                return (
                  <section key={floor} aria-label={rowName(floor)}
                    className={"px-2.5 pt-3 sm:px-5 " + (isNew ? "motion-safe:animate-[kos-pop_350ms_cubic-bezier(.2,1.4,.4,1)_both]" : "")}>
                    <div className="flex items-center gap-2">
                      <h3 className="min-w-0 flex-1 truncate font-display text-base font-bold text-stone-900">
                        {house ? <StreetSign>{rowName(floor)}</StreetSign> : rowName(floor)}
                        {drafts.length > 0 && <span className="ml-2 text-xs font-semibold text-gold-700">+{drafts.length} {t("baru", "new")}</span>}
                      </h3>
                      {isNew && allFloors.length > 1 && (
                        <button type="button" onClick={() => removeFloor(floor)} aria-label={t(`Hapus ${rowName(floor)}`, `Remove ${rowName(floor)}`)}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full key key-plain key-danger key-small">
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                      <div role="group" aria-label={t(`Jumlah kamar di ${rowName(floor)}`, `Number of rooms in ${rowName(floor)}`)} className="flex shrink-0 items-center rounded-full bg-white ring-1 ring-stone-200">
                        <button type="button" disabled={!canRemove && !free} onClick={() => (last ? removeDraft(last.key) : free && setEditing({ kind: "old", id: free.id, confirm: true }))}
                          aria-label={t(`Kurangi satu kamar di ${rowName(floor)}`, `Take away a room in ${rowName(floor)}`)}
                          title={canRemove || free ? undefined : last ? undefined : house ? t("Semua rumah di blok ini sudah dipakai.", "Every house in this block is in use.") : t("Semua kamar di lantai ini sudah dipakai.", "Every room on this floor is in use.")}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-full key key-plain key-small">
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <span key={total} aria-live="polite" className="min-w-7 text-center font-display text-lg font-bold tabular-nums text-stone-900 motion-safe:animate-[kos-pop_250ms_cubic-bezier(.2,1.4,.4,1)_both]">{total}</span>
                        <button type="button" onClick={() => addRoom(floor)} aria-label={t(`Tambah kamar di ${rowName(floor)}`, `Add a room in ${rowName(floor)}`)}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-full key key-plain key-small">
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <ul className={house ? "street street-doors mt-1 grid grid-cols-[repeat(auto-fill,minmax(4.6rem,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))]" : "mt-1 grid grid-cols-[repeat(auto-fit,minmax(4.25rem,1fr))] sm:grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] " + (ground ? "" : "house-rail")}>
                      {old.map((r) => {
                        const code = oldCode(r.id, r.code);
                        const renamed = code.trim() !== r.code;
                        return (
                          <Door key={r.id} house={house} code={code} tone={renamed ? "changed" : "saved"} bad={Boolean(problem(code))} open={editOld?.id === r.id}
                            note={renamed ? t(`, dulu ${r.code}`, `, was ${r.code}`) : ""}
                            label={t(`Ganti kode kamar ${code}`, `Change room ${code}'s code`)}
                            onClick={() => setEditing(editOld?.id === r.id ? null : { kind: "old", id: r.id })} />
                        );
                      })}
                      {drafts.map((d) => (
                        <Door key={d.key} house={house} code={d.code} tone="new" bad={Boolean(problem(d.code))} open={editNew?.key === d.key}
                          label={t(`Ganti kode kamar baru ${d.code}`, `Change new room ${d.code}'s code`)}
                          onClick={() => setEditing(editNew?.key === d.key ? null : { kind: "new", key: d.key })} />
                      ))}
                      {house && <li aria-hidden="true" className="contents"><StreetTrees /></li>}
                    </ul>
                    {editOld && (
                      <div className="flex flex-col items-center gap-2 py-3">
                        {editing?.kind === "old" && editing.confirm ? (
                          <Popup title={t(`Hapus kamar ${editOld.code}?`, `Delete room ${editOld.code}?`)} onClose={() => setEditing(null)}>
                            <p className="text-sm text-stone-700">{t("Tidak bisa dibatalkan.", "This can't be undone.")}</p>
                            <div className="flex justify-end gap-2">
                              <button type="button" data-safe onClick={() => setEditing(null)} className={popupNo}>{t("Batal", "Keep it")}</button>
                              <button type="button" disabled={deleting} onClick={() => removeSaved(editOld.id, editOld.code)} className={popupYes}>{deleting ? t("Menghapus…", "Deleting…") : t("Ya, hapus", "Yes, delete")}</button>
                            </div>
                          </Popup>
                        ) : (
                          renderEditor(editOld.id, { value: oldCode(editOld.id, editOld.code), label: t(`Kode kamar ${editOld.code}`, `Code for room ${editOld.code}`),
                          onChange: (v) => setRenames((prev) => ({ ...prev, [editOld.id]: v })), onDone: () => setEditing(null),
                          onRemove: editOld.inUse ? undefined : () => setEditing({ kind: "old", id: editOld.id, confirm: true }) })
                        )}
                        {editOld.inUse && <p className="max-w-xs text-center text-xs text-stone-600">{t("Tidak bisa dihapus: ada riwayat penghuni, fasilitas, atau servis.", "Can't be deleted: it has tenants, facilities or jobs on record.")}</p>}
                      </div>
                    )}
                    {editNew && (
                      <div className="flex justify-center py-3">
                        {renderEditor(editNew.key, { value: editNew.code, label: t("Kode kamar baru", "New room code"),
                          onChange: (v) => setDraft(editNew.key, v), onDone: () => setEditing(null), onRemove: canRemove ? () => removeDraft(editNew.key) : undefined })}
                      </div>
                    )}
                    <span aria-hidden="true" hidden={house} className={"-mx-2.5 block bg-map-slab sm:-mx-5 " + (ground ? "h-1" : "h-2")} />
                  </section>
                );
              })}
            </div>
          </div>
          {house ? <div aria-hidden="true" className="h-4 bg-map-grass" /> : <Street />}
        </Sky>

        <p className="mx-auto max-w-md text-center text-xs text-stone-500">
          {hasRooms
            ? t(
                "Kode yang diganti ikut berubah di tagihan dan riwayat. Pesan WhatsApp yang sudah terkirim tetap memakai kode lama.",
                "A changed code also changes on bills and history. WhatsApp messages already sent keep the old code.",
              )
            : house ? t("Mulai dari 1 blok berisi 3 rumah. Tambah atau kurangi sesuai kontrakan Anda.", "You start with 1 block of 3 houses. Add or remove to match yours.")
            : t("Kos baru mulai dari 1 lantai dan 1 kamar. Tambah lantai atau kamar sesuai kos Anda.", "A new kos starts with 1 floor and 1 room. Add floors or rooms to match your kos.")}
        </p>

        <FormError state={state} />
        {deleted && (
          <p role={deleted.error ? "alert" : "status"} className={"rounded-xl px-4 py-3 text-center text-sm font-semibold " + (deleted.error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900")}>
            {deleted.error ?? t(`Kamar ${deleted.code} dihapus.`, `Room ${deleted.code} deleted.`)}
          </p>
        )}
        {state.ok && state.added && !dirty && !deleted && (
          <p role="status" className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {state.added}
          </p>
        )}

        {dirty && (
          <div className="sticky bottom-24 z-10 flex justify-center md:bottom-4">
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

      {!finished && <div className="flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-4">
        <Link href="/setup?step=1" className={secondaryBtn}>{t("Kembali", "Back")}</Link>
        <Link href="/setup?step=3" aria-disabled={dirty} className={primaryBtn + (dirty ? " pointer-events-none opacity-50" : "")}>
          {hasRooms ? t("Lanjut ke harga", "Continue to prices") : t("Lewati dulu", "Skip for now")}
        </Link>
      </div>}
      {dirty && !finished && <p className="-mt-4 text-right text-xs text-stone-500">{t("Simpan dulu sebelum lanjut.", "Save first before continuing.")}</p>}
    </div>
  );
}

// ---- Step 3: rent per kos type, optional per-room prices, optional extras.
export type PriceValues = {
  occupants: ("putri" | "putra" | "pasutri")[];
  rateSingle: number | null;
  ratePutra: number | null;
  rateCouple: number | null;
  rentMonths: number | null;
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
const HOUSE_REASONS: [string, string][] = [
  ["Lebih besar", "Bigger"],
  ["Lebih kecil", "Smaller"],
  ["Lebih banyak kamar tidur", "More bedrooms"],
  ["Ada garasi", "Has a garage"],
  ["Posisi pojok", "Corner house"],
  ["Sudah berperabot", "Furnished"],
];

function ReasonPicker({ id, initial }: { id: string; initial: string | null }) {
  const t = useT();
  const house = useHouse();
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
        {(house ? HOUSE_REASONS : REASONS).map(([id_, en]) => {
          const on = parts.includes(id_);
          return (
            <button key={id_} type="button" onClick={() => toggle(id_)} aria-pressed={on}
              className={"key key-small min-h-9 rounded-full px-3 text-xs font-semibold " + (on ? "key-teal key-down" : "key-plain")}>
              {t(id_, en)}
            </button>
          );
        })}
      </div>
      <input name={`room:${id}:reason`} value={value} onChange={(e) => setValue(e.target.value.slice(0, 80))} maxLength={80}
        placeholder={house ? t("Catatan lain, misalnya: dekat jalan besar", "Other note, e.g. near the main road") : t("Catatan lain, misalnya: dekat tangga", "Other note, e.g. next to the stairs")}
        aria-label={t("Catatan alasan harga", "Price reason note")} className={inputClass + " py-2 text-sm"} />
      <p className="text-right text-[11px] text-stone-500">{value.length}/80</p>
    </div>
  );
}

// `finished`: only the rooms with their own price; the rest is in Pengaturan.
export function PricesStep(props: { values: PriceValues; rooms: RoomPrice[]; extras: ReactNode; finished?: boolean }) {
  // Rent and deposit typed in a free tool, as long as nothing is saved yet.
  const draft = useDraft(), v = props.values;
  const fresh = !props.finished && v.rentMonths == null && v.rateSingle == null && v.ratePutra == null && v.rateCouple == null;
  const values = fresh ? { ...v, rateSingle: draft.rent ?? null, deposit: draft.deposit ?? v.deposit } : v;
  return <Prices key={`${values.rateSingle}-${values.deposit}`} {...props} values={values} />;
}

function Prices({ values, rooms, extras, finished = false }: { values: PriceValues; rooms: RoomPrice[]; extras: ReactNode; finished?: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState(savePricesStep, initial);
  const [custom, setCustom] = useState<Set<string>>(() => new Set(rooms.filter((r) => r.single != null || r.putra != null || r.couple != null).map((r) => r.id)));
  const house = useHouse();
  const [term, setTerm] = useState(values.rentMonths ?? 12);
  const occLabel = { putri: house ? t("Sewa", "Rent") : t("Putri", "Women"), putra: t("Putra", "Men"), pasutri: t("Pasutri", "Married couple") };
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
        {finished && <input type="hidden" name="finished" value="1" />}
        {!finished && <><fieldset className="space-y-3">
          <legend className="font-semibold text-stone-900">{house ? t("Harga sewa", "Rent") : t("Sewa per bulan (harga umum)", "Rent per month (standard price)")}</legend>
          <p hidden={house} className="flex flex-wrap items-center gap-1.5 text-sm text-stone-600 [&[hidden]]:hidden">
            {t("Sesuai jenis kos Anda:", "Based on your kos type:")}
            {values.occupants.map((o) => (
              <span key={o} className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900 ring-1 ring-emerald-200">{occLabel[o]}</span>
            ))}
            <Link href="/setup?step=1" className="key key-plain key-small inline-flex min-h-9 items-center rounded-lg px-2.5 text-xs font-semibold">{t("ubah", "change")}</Link>
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            {values.occupants.map((o) => (
              <div key={o}>{money(OCC_COL[o], occLabel[o], kosPrice[o])}</div>
            ))}
            {house && (
              <TermField value={term} onChange={setTerm} />
            )}
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="font-semibold text-stone-900">{house ? t("Biaya masuk", "Move-in fees") : t("Biaya masuk dan tamu", "Move-in and guest fees")}</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            {money("booking_dp_amount", t("DP booking", "Booking down payment"), values.bookingDp, house ? t("Masuk ke sewa pertama.", "Goes toward the first rent.") : t("Masuk ke sewa bulan pertama.", "Goes toward month one's rent."))}
            {money("security_deposit_amount", "Deposit", values.deposit, t("Dikembalikan saat keluar. Isi 0 jika tidak ada.", "Returned at move-out. Enter 0 if none."))}
            {!house && money("guest_fee_per_night", t("Tamu / orang / malam", "Guest / person / night"), values.guestFee, t("Isi 0 jika gratis.", "Enter 0 if free."))}
          </div>
        </fieldset></>}

        {rooms.length > 0 && (
          <fieldset className="space-y-3">
            <legend className={finished ? "sr-only" : "font-semibold text-stone-900"}>{house ? t("Harga per rumah", "Price per house") : t("Kamar dengan harga beda", "Rooms with a different price")}</legend>
            <p className="text-sm text-stone-600">
              {house ? t("Isi rumah yang harganya beda, untuk satu masa sewa. Kosongkan untuk ikut harga di atas.", "Fill in the houses with another price, for one rent period. Leave blank to use the price above.") : t(
                "Misalnya kamar lebih besar atau kamar mandi dalam. Nyalakan kamarnya, lalu isi harganya. Kosongkan untuk ikut harga umum.",
                "For example a bigger room or one with its own bathroom. Switch the room on, then enter its price. Leave blank to use the standard price.",
              )}
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {rooms.map((r) => {
                const special = custom.has(r.id);
                const on = house || special; // a kontrakan: a price field for every house
                const val = { putri: r.single, putra: r.putra, pasutri: r.couple };
                return (
                  <li key={r.id} className={"rounded-xl bg-white p-3 ring-1 ring-stone-200"}>
                    <input type="hidden" name="room_ids" value={r.id} />
                    <input type="hidden" name={`room:${r.id}:code`} value={r.code} />
                    {house && <><input type="hidden" name={`room:${r.id}:custom`} value="on" /><p className="font-semibold tabular-nums text-stone-900">{t("Rumah", "House")} {r.code}</p></>}
                    {!house && <label className="flex min-h-11 cursor-pointer items-center gap-3">
                      <input type="checkbox" name={`room:${r.id}:custom`} checked={on} onChange={() => toggle(r.id)} className="peer sr-only" />
                      <span aria-hidden="true" className={"switch relative h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-emerald-600/30 " + (on ? "bg-emerald-600" : "bg-stone-300")}>
                        <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all " + (on ? "left-[1.375rem]" : "left-0.5")} />
                      </span>
                      <span className="font-semibold tabular-nums text-stone-900">{t("Kamar", "Room")} {r.code}</span>
                      <span className="text-xs text-stone-500">{on ? t("harga khusus", "special price") : t("harga umum", "standard price")}</span>
                    </label>}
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
                    {on && (house ? (
                      <details className="mt-1" open={Boolean(r.reason)}>
                        <summary className="key key-plain key-small inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 text-sm font-semibold"><MessageCircleQuestionMark className="h-4 w-4 text-gold-600" aria-hidden="true" />{t("Alasan harganya beda", "Why the price differs")}</summary>
                        <ReasonPicker id={r.id} initial={r.reason} />
                      </details>
                    ) : <ReasonPicker id={r.id} initial={r.reason} />)}
                    {!on && r.reason && <p className="mt-1 text-xs text-stone-500">{r.reason}</p>}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}
        <FormError state={state} />
      </form>

      {!finished && <details className="group rounded-2xl bg-stone-50 ring-1 ring-stone-200">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold text-stone-800">
          <Sparkles className="h-4 w-4 text-gold-600" aria-hidden="true" />
          {house ? t("Opsional: denda telat", "Optional: late fee") : t("Opsional: diskon bayar di muka & denda telat", "Optional: pay-ahead discount & late fee")}
          <span className="ml-auto text-xs font-normal text-stone-500 group-open:hidden">{t("bisa nanti di Pengaturan", "can wait, it's in Settings")}</span>
          <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:ml-auto group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-6 px-4 pb-4">{extras}</div>
      </details>}

      <div className="flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-4">
        {!finished && <Link href="/setup?step=2" className={secondaryBtn}>{t("Kembali", "Back")}</Link>}
        <button type="submit" form="prices-form" disabled={pending} className={primaryBtn}>
          {pending ? t("Menyimpan…", "Saving…") : finished ? t("Simpan harga", "Save prices") : t("Simpan & lanjut", "Save & continue")}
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
