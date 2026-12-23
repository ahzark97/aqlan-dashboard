"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n";
import { isOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";

// Setup wizard steps 2–4. Each step saves only its own fields, so nothing
// else in property_settings is touched (unlike the full Pengaturan form).

export type StepState = { ok: boolean; error: string | null; field?: string; added?: string };

// ---- Step 2: rooms. Only adds rooms; never renumbers or deletes them.
export async function addRooms(_prev: StepState, formData: FormData): Promise<StepState> {
  const { t } = await getT();
  if (!(await isOwner())) return { ok: false, error: t("Hanya pemilik yang bisa menambah kamar.", "Only an owner can add rooms.") };
  const floor = Number(formData.get("floor"));
  const count = Number(formData.get("count"));
  if (!Number.isInteger(floor) || floor < 1 || floor > 9) {
    return { ok: false, error: t("Pilih lantai 1–9.", "Choose floor 1–9."), field: "floor" };
  }
  if (!Number.isInteger(count) || count < 1 || count > 30) {
    return { ok: false, error: t("Jumlah kamar 1–30 sekali tambah.", "Add 1–30 rooms at a time."), field: "count" };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_rooms", { p_floor: floor, p_count: count });
  if (error) {
    console.error("add_rooms", error.code, error.message);
    return { ok: false, error: t("Kamar belum tersimpan. Coba lagi.", "The rooms weren't saved. Try again.") };
  }
  revalidatePath("/", "layout");
  return {
    ok: true,
    error: null,
    added: t(`${count} kamar ditambahkan di lantai ${floor}.`, `${count} room${count === 1 ? "" : "s"} added on floor ${floor}.`),
  };
}

// ---- Step 3: rent and deposit.
const PRICE_LIMITS = {
  rate_single: [100_000, 50_000_000],
  rate_putra: [100_000, 50_000_000],
  rate_couple: [100_000, 50_000_000],
  booking_dp_amount: [0, 50_000_000],
  security_deposit_amount: [0, 50_000_000],
  guest_fee_per_night: [0, 5_000_000],
} as const;
type PriceField = keyof typeof PRICE_LIMITS;

export async function savePricesStep(_prev: StepState, formData: FormData): Promise<StepState> {
  const { t } = await getT();
  if (!(await isOwner())) return { ok: false, error: t("Hanya pemilik yang bisa mengubah harga.", "Only an owner can change prices.") };
  const labels: Record<PriceField, string> = {
    rate_single: t("Sewa putri", "Women's rent"),
    rate_putra: t("Sewa putra", "Men's rent"),
    rate_couple: t("Sewa pasutri", "Couples' rent"),
    booking_dp_amount: t("DP booking", "Booking down payment"),
    security_deposit_amount: "Deposit",
    guest_fee_per_night: t("Biaya tamu per malam", "Guest fee per night"),
  };
  const update: Partial<Record<PriceField, number>> = {};
  // Only the fields this kos shows are sent; the rest stay as they are.
  for (const name of Object.keys(PRICE_LIMITS) as PriceField[]) {
    if (!formData.has(name)) continue;
    const [min, max] = PRICE_LIMITS[name];
    const value = parseRupiah(formData.get(name));
    if (value == null) return { ok: false, error: t(`${labels[name]} belum diisi.`, `${labels[name]} is empty.`), field: name };
    if (value < min || value > max) {
      return {
        ok: false,
        error: t(
          `${labels[name]} di luar batas wajar (Rp${min.toLocaleString("id-ID")}–Rp${max.toLocaleString("id-ID")}).`,
          `${labels[name]} is outside the sensible range (Rp${min.toLocaleString("id-ID")}–Rp${max.toLocaleString("id-ID")}).`,
        ),
        field: name,
      };
    }
    update[name] = value;
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("property_settings")
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq("id", true)
    .select("id");
  if (error || !data?.length) return { ok: false, error: t("Harga belum tersimpan. Coba lagi.", "The prices weren't saved. Try again.") };
  revalidatePath("/", "layout");
  redirect("/setup?step=4");
}

// ---- Step 4: transfer account.
export async function saveBankStep(_prev: StepState, formData: FormData): Promise<StepState> {
  const { t } = await getT();
  if (!(await isOwner())) return { ok: false, error: t("Hanya pemilik yang bisa mengubah rekening.", "Only an owner can change the account.") };
  const bankName = String(formData.get("bank_name") ?? "").trim().replace(/\s+/g, " ");
  const accountNumber = String(formData.get("bank_account_number") ?? "").replace(/[\s.-]/g, "");
  const accountHolder = String(formData.get("bank_account_holder") ?? "").trim().replace(/\s+/g, " ");
  if (bankName.length < 2 || bankName.length > 60) {
    return { ok: false, error: t("Isi nama bank, misalnya BCA atau BRI.", "Enter the bank name, e.g. BCA or BRI."), field: "bank_name" };
  }
  if (!/^\d{5,30}$/.test(accountNumber)) {
    return { ok: false, error: t("Nomor rekening hanya angka (5–30 digit).", "The account number is digits only (5–30)."), field: "bank_account_number" };
  }
  if (accountHolder.length < 2 || accountHolder.length > 80) {
    return { ok: false, error: t("Isi nama pemilik rekening.", "Enter the account holder's name."), field: "bank_account_holder" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("property_settings")
    .update({
      bank_name: bankName,
      bank_account_number: accountNumber,
      bank_account_holder: accountHolder,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true)
    .select("id");
  if (error || !data?.length) return { ok: false, error: t("Rekening belum tersimpan. Coba lagi.", "The account wasn't saved. Try again.") };
  revalidatePath("/", "layout");
  redirect("/setup?step=selesai");
}
