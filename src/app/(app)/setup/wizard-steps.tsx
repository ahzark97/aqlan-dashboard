"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { BedDouble, Building2, Landmark, Minus, Plus } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { keepOnError } from "@/lib/submit";
import { addRooms, saveBankStep, savePricesStep, type StepState } from "./wizard-actions";

const initial: StepState = { ok: false, error: null };

const primaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-5 font-semibold text-cream hover:bg-brand-hover disabled:opacity-60";
const secondaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-5 font-semibold text-stone-800 ring-1 ring-stone-300 hover:ring-stone-400";

export type FloorRooms = { floor: number; codes: string[] };

// ---- Step 2: rooms by floor. Existing rooms are shown, never changed here.
export function RoomsStep({ floors }: { floors: FloorRooms[] }) {
  const t = useT();
  const [state, action, pending] = useActionState(addRooms, initial);
  const highestFloor = floors.reduce((m, f) => Math.max(m, f.floor), 0);
  const newFloor = highestFloor + 1;
  const [floor, setFloor] = useState(floors.length ? newFloor <= 9 ? newFloor : highestFloor : 1);
  const [count, setCount] = useState(4);

  const existing = floors.find((f) => f.floor === floor);
  const nextNo = existing ? Math.max(...existing.codes.map((c) => Number(c.split("-")[1]))) + 1 : 1;
  const preview = Array.from({ length: Math.min(count, 30) }, (_, i) => `${floor}-${nextNo + i}`);
  const choices = Array.from(new Set([...floors.map((f) => f.floor), ...(newFloor <= 9 ? [newFloor] : [])])).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      {floors.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-stone-700">{t("Kamar yang sudah ada", "Rooms you already have")}</h3>
          <ul className="space-y-2">
            {[...floors].sort((a, b) => b.floor - a.floor).map((f) => (
              <li key={f.floor} className="flex flex-wrap items-center gap-2 rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200">
                <span className="mr-1 inline-flex min-w-20 items-center gap-1.5 text-sm font-semibold text-stone-800">
                  <Building2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  {t(`Lantai ${f.floor}`, `Floor ${f.floor}`)}
                </span>
                {f.codes.map((c) => (
                  <span key={c} className="rounded-lg bg-white px-2.5 py-1 text-sm font-medium tabular-nums text-stone-800 ring-1 ring-stone-200">
                    {c}
                  </span>
                ))}
              </li>
            ))}
          </ul>
          <p className="text-xs text-stone-500">
            {t(
              "Kamar yang sudah ada tidak diubah di sini. Untuk menutup kamar sementara, buka halaman kamarnya.",
              "Existing rooms aren't changed here. To close a room for a while, open that room's page.",
            )}
          </p>
        </div>
      ) : (
        <p className="rounded-2xl bg-gold-50 p-4 text-sm text-stone-800 ring-1 ring-gold-200">
          {t("Belum ada kamar. Mulai dari lantai 1.", "No rooms yet. Start with floor 1.")}
        </p>
      )}

      <form onSubmit={keepOnError(action)} className="space-y-4 rounded-2xl p-4 ring-1 ring-stone-200">
        <h3 className="font-semibold text-stone-900">{t("Tambah kamar", "Add rooms")}</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("Lantai", "Floor")} htmlFor="floor" error={errorFor(state, "floor")}>
            <select id="floor" name="floor" value={floor} onChange={(e) => setFloor(Number(e.target.value))} className={inputClass} {...invalidProps(state, "floor")}>
              {choices.map((n) => (
                <option key={n} value={n}>
                  {floors.some((f) => f.floor === n) ? t(`Lantai ${n}`, `Floor ${n}`) : t(`Lantai ${n} (baru)`, `Floor ${n} (new)`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("Jumlah kamar", "Number of rooms")} htmlFor="count" error={errorFor(state, "count")}>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setCount((c) => Math.max(1, c - 1))} aria-label={t("Kurangi", "Fewer")}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-stone-300 hover:bg-stone-50">
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <input id="count" name="count" type="number" inputMode="numeric" min={1} max={30} value={count}
                onChange={(e) => setCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                className={inputClass + " text-center tabular-nums"} {...invalidProps(state, "count")} />
              <button type="button" onClick={() => setCount((c) => Math.min(30, c + 1))} aria-label={t("Tambah", "More")}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-stone-300 hover:bg-stone-50">
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </Field>
        </div>
        <div>
          <p className="text-xs font-medium text-stone-600">{t("Kode kamar baru", "New room codes")}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {preview.map((c) => (
              <span key={c} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-sm font-semibold tabular-nums text-emerald-900 ring-1 ring-emerald-200">
                <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                {c}
              </span>
            ))}
          </div>
        </div>
        <FormError state={state} />
        {state.ok && state.added && (
          <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">{state.added}</p>
        )}
        <button type="submit" disabled={pending} className={primaryBtn}>
          {pending ? t("Menyimpan…", "Saving…") : t(`Tambah ${count} kamar`, `Add ${count} room${count === 1 ? "" : "s"}`)}
        </button>
      </form>

      <div className="flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-4">
        <Link href="/setup?step=1" className={secondaryBtn}>{t("Kembali", "Back")}</Link>
        <Link href="/setup?step=3" className={primaryBtn}>
          {floors.length ? t("Lanjut ke harga", "Continue to prices") : t("Lewati dulu", "Skip for now")}
        </Link>
      </div>
    </div>
  );
}

// ---- Step 3: rent per tenant type, booking DP, deposit, guest fee.
export type PriceValues = {
  occupants: ("putri" | "putra" | "pasutri")[];
  rateSingle: number | null;
  ratePutra: number | null;
  rateCouple: number | null;
  bookingDp: number | null;
  deposit: number | null;
  guestFee: number | null;
};

export function PricesStep({ values }: { values: PriceValues }) {
  const t = useT();
  const [state, action, pending] = useActionState(savePricesStep, initial);
  const money = (name: string, label: string, value: number | null, hint?: string) => (
    <div>
      <Field label={label} htmlFor={name} error={errorFor(state, name)}>
        <MoneyInput id={name} name={name} defaultValue={value} invalid={invalidProps(state, name)} />
      </Field>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  );
  return (
    <form onSubmit={keepOnError(action)} className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="font-semibold text-stone-900">{t("Sewa per bulan", "Rent per month")}</legend>
        <p className="text-sm text-stone-600">
          {t("Mengikuti jenis kos di langkah 1. Penghuni lama tetap di harga saat masuk.", "Follows the kos type from step 1. Current tenants keep their move-in price.")}
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          {values.occupants.includes("putri") && money("rate_single", t("Putri", "Women"), values.rateSingle)}
          {values.occupants.includes("putra") && money("rate_putra", t("Putra", "Men"), values.ratePutra ?? values.rateSingle)}
          {values.occupants.includes("pasutri") && money("rate_couple", t("Pasutri", "Married couple"), values.rateCouple)}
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
      <FormError state={state} />
      <div className="flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-4">
        <Link href="/setup?step=2" className={secondaryBtn}>{t("Kembali", "Back")}</Link>
        <button type="submit" disabled={pending} className={primaryBtn}>
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan & lanjut", "Save & continue")}
        </button>
      </div>
    </form>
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
