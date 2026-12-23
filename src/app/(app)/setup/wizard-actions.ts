"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n";
import { isOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";
import { isRoomCode } from "@/lib/room-code";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Setup wizard steps 2–4. Each step saves only its own fields, so nothing
// else in property_settings is touched (unlike the full Pengaturan form).

export type StepState = { ok: boolean; error: string | null; field?: string; added?: string; savedAt?: number };

// ---- Step 2: rooms. Only adds rooms; never renumbers or deletes them.
// The form sends `rooms` as JSON: [{ floor, code }]. Codes are free-form
// (ROOM_CODE), the suggested default is floor-number.
export async function saveNewRooms(_prev: StepState, formData: FormData): Promise<StepState> {
  const { t } = await getT();
  if (!(await isOwner())) return { ok: false, error: t("Hanya pemilik yang bisa menambah kamar.", "Only an owner can add rooms.") };
  let list: unknown;
  try {
    list = JSON.parse(String(formData.get("rooms") ?? "[]"));
  } catch {
    list = null;
  }
  if (!Array.isArray(list) || list.length === 0) return { ok: false, error: t("Belum ada kamar baru untuk disimpan.", "No new rooms to save yet.") };
  if (list.length > 200) return { ok: false, error: t("Maksimal 200 kamar sekali simpan.", "At most 200 rooms per save.") };
  const rows: { floor: number; code: string }[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const floor = Number((item as { floor?: unknown })?.floor);
    const code = String((item as { code?: unknown })?.code ?? "").trim();
    if (!Number.isInteger(floor) || floor < 0 || floor > 30) return { ok: false, error: t("Lantai harus 0–30.", "Floors must be 0–30.") };
    if (!isRoomCode(code)) {
      return {
        ok: false,
        error: t(
          `Kode "${code || "kosong"}" belum pas. Pakai huruf, angka, atau tanda strip (maks. 12).`,
          `Code "${code || "empty"}" isn't valid. Use letters, digits or dashes (max 12).`,
        ),
        field: `code:${code}`,
      };
    }
    const key = code.toLowerCase();
    if (seen.has(key)) return { ok: false, error: t(`Kode ${code} dipakai dua kali.`, `Code ${code} is used twice.`), field: `code:${code}` };
    seen.add(key);
    rows.push({ floor, code });
  }
  const supabase = await createClient();
  const { data: existing } = await supabase.from("rooms").select("code");
  const taken = (existing ?? []).find((r) => seen.has(String(r.code).toLowerCase()));
  if (taken) return { ok: false, error: t(`Kode ${taken.code} sudah dipakai kamar lain.`, `Code ${taken.code} is already used by another room.`), field: `code:${taken.code}` };

  const { error } = await supabase.from("rooms").insert(rows);
  if (error) {
    console.error("insert rooms", error.code, error.message);
    return { ok: false, error: t("Kamar belum tersimpan. Coba lagi.", "The rooms weren't saved. Try again.") };
  }
  revalidatePath("/", "layout");
  return {
    ok: true,
    error: null,
    savedAt: Date.now(),
    added: t(`${rows.length} kamar baru tersimpan!`, `${rows.length} new room${rows.length === 1 ? "" : "s"} saved!`),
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

  // Per-room prices. `room_ids` lists every room shown; a room with its
  // "different price" switch on sends room:<id>:<column> values. Blank = kos price.
  const ids = formData.getAll("room_ids").map(String).filter((id) => UUID.test(id));
  const upserts: { room_id: string; rate_single: number | null; rate_putra: number | null; rate_couple: number | null; updated_at: string }[] = [];
  const clear: string[] = [];
  for (const id of ids) {
    const row = { room_id: id, rate_single: null as number | null, rate_putra: null as number | null, rate_couple: null as number | null, updated_at: new Date().toISOString() };
    if (formData.get(`room:${id}:custom`) === "on") {
      for (const col of ["rate_single", "rate_putra", "rate_couple"] as const) {
        const raw = String(formData.get(`room:${id}:${col}`) ?? "").trim();
        if (!raw) continue;
        const v = parseRupiah(raw);
        const code = String(formData.get(`room:${id}:code`) ?? "");
        if (v == null || v < 100_000 || v > 50_000_000) {
          return { ok: false, error: t(`Harga kamar ${code} di luar batas wajar (Rp100.000–Rp50.000.000).`, `Room ${code}'s price is outside the sensible range (Rp100.000–Rp50.000.000).`), field: `room:${id}:${col}` };
        }
        row[col] = v;
      }
    }
    if (row.rate_single == null && row.rate_putra == null && row.rate_couple == null) clear.push(id);
    else upserts.push(row);
  }
  if (upserts.length) {
    const { error: e } = await supabase.from("room_rates").upsert(upserts);
    if (e) return { ok: false, error: t("Harga umum tersimpan, tapi harga per kamar gagal. Coba lagi.", "Kos prices saved, but room prices failed. Try again.") };
  }
  if (clear.length) await supabase.from("room_rates").delete().in("room_id", clear);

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
