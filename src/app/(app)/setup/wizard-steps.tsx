"use client";

import Link from "next/link";
import { useActionState, useMemo, useState, type ReactNode } from "react";
import { BedDouble, Building2, Landmark, Lock, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { keepOnError } from "@/lib/submit";
import { defaultRoomCode, isRoomCode } from "@/lib/room-code";
import { saveBankStep, saveNewRooms, savePricesStep, type StepState } from "./wizard-actions";

const initial: StepState = { ok: false, error: null };

const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 font-semibold text-cream hover:bg-brand-hover disabled:opacity-60";
const secondaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-5 font-semibold text-stone-800 ring-1 ring-stone-300 hover:ring-stone-400";

export type FloorRooms = { floor: number; codes: string[] };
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
// Existing rooms are locked chips; new rooms are editable code chips.
export function RoomsStep({ floors, kosName }: { floors: FloorRooms[]; kosName: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveNewRooms, initial);
  const [plan, setPlan] = useState<NewFloor[]>([]);

  // After a save the new rooms come back as existing ones (revalidatePath
  // re-renders the page), so clear the drafts once per save.
  const [clearedFor, setClearedFor] = useState<number | undefined>(undefined);
  if (state.ok && state.savedAt && state.savedAt !== clearedFor) {
    setClearedFor(state.savedAt);
    setPlan([]);
  }

  const allFloors = useMemo(() => {
    const nums = new Set([...floors.map((f) => f.floor), ...plan.map((p) => p.floor)]);
    return [...nums].sort((a, b) => b - a);
  }, [floors, plan]);

  const existingCodes = floors.flatMap((f) => f.codes);
  const draftCodes = plan.flatMap((p) => p.drafts.map((d) => d.code.trim()));
  const counts = new Map<string, number>();
  for (const c of [...existingCodes, ...draftCodes]) counts.set(c.toLowerCase(), (counts.get(c.toLowerCase()) ?? 0) + 1);
  const problem = (code: string) =>
    !isRoomCode(code.trim()) ? t("Huruf, angka, strip", "Letters, digits, dashes") : (counts.get(code.trim().toLowerCase()) ?? 0) > 1 ? t("Kode dobel", "Duplicate") : null;
  const newCount = draftCodes.length;
  const hasProblem = plan.some((p) => p.drafts.some((d) => problem(d.code)));

  function addRoom(floor: number) {
    setPlan((prev) => {
      const list = prev.some((p) => p.floor === floor) ? prev : [...prev, { floor, drafts: [] }];
      return list.map((p) => {
        if (p.floor !== floor) return p;
        const used = [...(floors.find((f) => f.floor === floor)?.codes ?? []), ...p.drafts.map((d) => d.code)];
        return { ...p, drafts: [...p.drafts, { key: nextKey(), code: defaultRoomCode(floor, highestNo(floor, used) + 1) }] };
      });
    });
  }
  function addFloor() {
    const top = allFloors.length ? Math.max(...allFloors) : 0;
    if (top >= 30) return;
    const floor = top + 1;
    setPlan((prev) => [...prev, { floor, drafts: [1, 2, 3].map((n) => ({ key: nextKey(), code: defaultRoomCode(floor, n) })) }]);
  }
  const setCode = (floor: number, key: number, code: string) =>
    setPlan((prev) => prev.map((p) => (p.floor === floor ? { ...p, drafts: p.drafts.map((d) => (d.key === key ? { ...d, code } : d)) } : p)));
  const removeRoom = (floor: number, key: number) =>
    setPlan((prev) => prev.map((p) => (p.floor === floor ? { ...p, drafts: p.drafts.filter((d) => d.key !== key) } : p)).filter((p) => p.drafts.length || floors.some((f) => f.floor === p.floor)));
  const removeFloor = (floor: number) => setPlan((prev) => prev.filter((p) => p.floor !== floor));

  const payload = JSON.stringify(plan.flatMap((p) => p.drafts.map((d) => ({ floor: p.floor, code: d.code.trim() }))));

  return (
    <div className="space-y-6">
      <form onSubmit={keepOnError(action)} className="space-y-5">
        <input type="hidden" name="rooms" value={payload} />

        <div className="mx-auto max-w-3xl">
          {/* Roof */}
          <div className="relative mx-auto h-14 w-[92%]" aria-hidden="true">
            <div className="absolute inset-0 bg-brand [clip-path:polygon(6%_100%,50%_0,94%_100%)]" />
            <p className="absolute inset-x-0 bottom-2 truncate px-24 text-center text-sm font-semibold text-cream">{kosName || "Kos"}</p>
          </div>

          <div className="space-y-2 rounded-b-2xl rounded-t-md bg-stone-100 p-2 ring-1 ring-stone-200 sm:p-3">
            <button
              type="button"
              onClick={addFloor}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gold-400 bg-gold-50 font-semibold text-stone-800 hover:bg-gold-100"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              {allFloors.length ? t("Tambah lantai di atas", "Add a floor on top") : t("Tambah lantai pertama", "Add the first floor")}
            </button>

            {allFloors.length === 0 && (
              <p className="px-2 py-6 text-center text-sm text-stone-600">
                {t("Kos Anda belum punya kamar. Mulai dari lantai 1, lalu tambah kamarnya.", "Your kos has no rooms yet. Start with floor 1, then add its rooms.")}
              </p>
            )}

            {allFloors.map((floor) => {
              const old = floors.find((f) => f.floor === floor)?.codes ?? [];
              const drafts = plan.find((p) => p.floor === floor)?.drafts ?? [];
              const isNew = old.length === 0;
              return (
                <section
                  key={floor}
                  aria-label={t(`Lantai ${floor}`, `Floor ${floor}`)}
                  className={
                    "rounded-xl bg-white p-3 ring-1 motion-safe:animate-[kos-pop_350ms_cubic-bezier(.2,1.4,.4,1)_both] " +
                    (drafts.length ? "ring-gold-300" : "ring-stone-200")
                  }
                >
                  <div className="mb-2 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-2.5 py-1 text-sm font-semibold text-cream">
                      <Building2 className="h-4 w-4" aria-hidden="true" />
                      {t(`Lantai ${floor}`, `Floor ${floor}`)}
                    </span>
                    <span className="text-xs text-stone-500">
                      {t(`${old.length + drafts.length} kamar`, `${old.length + drafts.length} rooms`)}
                      {drafts.length > 0 && <span className="font-semibold text-gold-700"> · +{drafts.length} {t("baru", "new")}</span>}
                    </span>
                    {isNew && (
                      <button type="button" onClick={() => removeFloor(floor)} aria-label={t(`Hapus lantai ${floor}`, `Remove floor ${floor}`)}
                        className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-red-700">
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {old.map((c) => (
                      <span key={c} title={t("Kamar yang sudah ada", "Existing room")}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-sm font-semibold tabular-nums text-emerald-900 ring-1 ring-emerald-200">
                        <Lock className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                        {c}
                      </span>
                    ))}
                    {drafts.map((d) => {
                      const err = problem(d.code);
                      return (
                        <span key={d.key} className="motion-safe:animate-[kos-pop_300ms_cubic-bezier(.2,1.4,.4,1)_both]">
                          <span className={"inline-flex min-h-11 items-center rounded-xl bg-gold-50 pl-2 ring-2 " + (err ? "ring-red-400" : "ring-gold-300")}>
                            <BedDouble className="h-4 w-4 shrink-0 text-gold-700" aria-hidden="true" />
                            <input
                              value={d.code}
                              onChange={(e) => setCode(floor, d.key, e.target.value)}
                              maxLength={12}
                              aria-label={t("Kode kamar", "Room code")}
                              aria-invalid={err ? true : undefined}
                              className="w-16 bg-transparent px-1.5 text-sm font-semibold tabular-nums text-stone-900 outline-none"
                            />
                            <button type="button" onClick={() => removeRoom(floor, d.key)} aria-label={t(`Hapus kamar ${d.code}`, `Remove room ${d.code}`)}
                              className="inline-flex h-11 w-9 items-center justify-center text-stone-500 hover:text-red-700">
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </span>
                          {err && <span className="mt-0.5 block text-xs font-medium text-red-700">{err}</span>}
                        </span>
                      );
                    })}
                    <button type="button" onClick={() => addRoom(floor)}
                      className="inline-flex min-h-11 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-emerald-800 border-2 border-dashed border-emerald-300 hover:bg-emerald-50">
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      {t("Kamar", "Room")}
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
          {/* Ground */}
          <div className="mx-auto h-2 w-[104%] -translate-x-[2%] rounded-full bg-emerald-700/70" aria-hidden="true" />
        </div>

        <p className="text-center text-xs text-stone-500">
          {t(
            "Kode bisa diubah: klik kode kamar baru lalu ketik, misalnya A1 atau VIP-2. Kamar lama terkunci di sini.",
            "Codes can be changed: tap a new room's code and type, e.g. A1 or VIP-2. Existing rooms are locked here.",
          )}
        </p>

        <FormError state={state} />
        {state.ok && state.added && (
          <p role="status" className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {state.added}
          </p>
        )}

        {newCount > 0 && (
          <div className="sticky bottom-20 z-10 flex justify-center md:bottom-4">
            <button type="submit" disabled={pending || hasProblem} className={primaryBtn + " shadow-lg"}>
              {pending ? t("Menyimpan…", "Saving…") : t(`Simpan ${newCount} kamar baru`, `Save ${newCount} new room${newCount === 1 ? "" : "s"}`)}
            </button>
          </div>
        )}
      </form>

      <div className="flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-4">
        <Link href="/setup?step=1" className={secondaryBtn}>{t("Kembali", "Back")}</Link>
        <Link href="/setup?step=3" aria-disabled={newCount > 0} className={primaryBtn + (newCount > 0 ? " pointer-events-none opacity-50" : "")}>
          {existingCodes.length ? t("Lanjut ke harga", "Continue to prices") : t("Lewati dulu", "Skip for now")}
        </Link>
      </div>
      {newCount > 0 && (
        <p className="-mt-4 text-right text-xs text-stone-500">{t("Simpan kamar baru dulu sebelum lanjut.", "Save the new rooms before continuing.")}</p>
      )}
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
export type RoomPrice = { id: string; code: string; floor: number; single: number | null; putra: number | null; couple: number | null };

const OCC_COL = { putri: "rate_single", putra: "rate_putra", pasutri: "rate_couple" } as const;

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
