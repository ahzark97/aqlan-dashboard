"use server";

import { isHouse } from "@/lib/house";
import { RENT_MAX, isRentMonths } from "@/lib/rent-term";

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

// ---- Step 2: rooms. Adds new rooms and renames existing ones (deleting is
// deleteRoom below). The form sends JSON: `rooms` = [{ floor, code }] for new rooms,
// `renames` = [{ id, code }] for existing rooms whose code changed.
// Both run in one transaction (save_rooms), so a swap 3-1 <-> 3-2 works.
export async function saveRooms(_prev: StepState, formData: FormData): Promise<StepState> {
  const { t } = await getT();
  if (!(await isOwner())) return { ok: false, error: t("Hanya pemilik yang bisa mengubah kamar.", "Only an owner can change rooms.") };
  const parse = (k: string): unknown[] | null => {
    try {
      const v = JSON.parse(String(formData.get(k) ?? "[]"));
      return Array.isArray(v) ? v : null;
    } catch {
      return null;
    }
  };
  const newList = parse("rooms");
  const renameList = parse("renames");
  if (!newList || !renameList) return { ok: false, error: t("Data kamar tidak valid.", "Invalid room data.") };
  if (newList.length + renameList.length === 0) return { ok: false, error: t("Belum ada perubahan untuk disimpan.", "Nothing to save yet.") };
  if (newList.length > 200 || renameList.length > 200) return { ok: false, error: t("Maksimal 200 kamar sekali simpan.", "At most 200 rooms per save.") };

  const badCode = (code: string): StepState => ({
    ok: false,
    error: t(`Kode "${code || "kosong"}" belum pas. Pakai huruf, angka, atau strip (maks. 12).`, `Code "${code || "empty"}" isn't valid. Use letters, digits or dashes (max 12).`),
  });
  const rooms: { floor: number; code: string }[] = [];
  for (const item of newList) {
    const floor = Number((item as { floor?: unknown })?.floor);
    const code = String((item as { code?: unknown })?.code ?? "").trim();
    if (!Number.isInteger(floor) || floor < 0 || floor > 30) return { ok: false, error: t("Lantai harus 0–30.", "Floors must be 0–30.") };
    if (!isRoomCode(code)) return badCode(code);
    rooms.push({ floor, code });
  }
  const renames: { id: string; code: string }[] = [];
  for (const item of renameList) {
    const id = String((item as { id?: unknown })?.id ?? "");
    const code = String((item as { code?: unknown })?.code ?? "").trim();
    if (!UUID.test(id)) return { ok: false, error: t("Kamar tidak dikenal.", "Unknown room.") };
    if (!isRoomCode(code)) return badCode(code);
    renames.push({ id, code });
  }

  // Final codes must be unique (case-insensitive), counting rooms not touched.
  const supabase = await createClient();
  const { data: existing } = await supabase.from("rooms").select("id, code");
  const renamed = new Map(renames.map((r) => [r.id, r.code]));
  const finalCodes = [...(existing ?? []).map((r) => renamed.get(r.id) ?? String(r.code)), ...rooms.map((r) => r.code)];
  const seen = new Set<string>();
  for (const c of finalCodes) {
    const k = c.toLowerCase();
    if (seen.has(k)) return { ok: false, error: t(`Kode ${c} dipakai dua kali.`, `Code ${c} is used twice.`) };
    seen.add(k);
  }

  const { error } = await supabase.rpc("save_rooms", { p_renames: renames, p_new: rooms });
  if (error) {
    console.error("save_rooms", error.code, error.message);
    return { ok: false, error: t("Kamar belum tersimpan. Coba lagi.", "The rooms weren't saved. Try again.") };
  }
  revalidatePath("/", "layout");
  const parts: string[] = [];
  if (rooms.length) parts.push(t(`${rooms.length} kamar baru`, `${rooms.length} new room${rooms.length === 1 ? "" : "s"}`));
  if (renames.length) parts.push(t(`${renames.length} kode diganti`, `${renames.length} code${renames.length === 1 ? "" : "s"} changed`));
  return { ok: true, error: null, savedAt: Date.now(), added: parts.join(t(" dan ", " and ")) + t(" tersimpan!", " saved!") };
}

// Deletes one saved room, for a room added by mistake. A room with tenants
// (past ones too), facilities or jobs stays: the database refuses the first
// two (foreign keys), and jobs would silently lose their room.
export async function deleteRoom(id: string): Promise<StepState> {
  const { t } = await getT();
  if (!(await isOwner())) return { ok: false, error: t("Hanya pemilik yang bisa menghapus kamar.", "Only an owner can delete rooms.") };
  if (!UUID.test(id)) return { ok: false, error: t("Kamar tidak dikenal.", "Unknown room.") };
  const inUse: StepState = { ok: false, error: t("Kamar ini punya riwayat penghuni, fasilitas, atau servis, jadi tidak bisa dihapus.", "This room has tenants, facilities or jobs on record, so it can't be deleted.") };
  const failed: StepState = { ok: false, error: t("Kamar belum terhapus. Coba lagi.", "The room wasn't deleted. Try again.") };
  const supabase = await createClient();
  const { data: jobs, error: jobsError } = await supabase.from("service_jobs").select("id").eq("room_id", id).limit(1);
  if (jobsError) return failed;
  if (jobs.length) return inUse;
  const { data, error } = await supabase.from("rooms").delete().eq("id", id).select("id");
  if (error?.code === "23503" || error?.code === "23001") return inUse; // which one depends on the Postgres version
  if (error || !data.length) {
    if (error) console.error("delete_room", error.code, error.message);
    return failed;
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null };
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
    guest_fee_per_night: t("Tamu per orang per malam", "Guest per person per night"),
  };
  const house = await isHouse();
  const update: Partial<Record<PriceField | "rent_months", number>> = {};
  const months = Number(formData.get("rent_months"));
  if (house && isRentMonths(months)) update.rent_months = months;
  // Only the fields this kos shows are sent; the rest stay as they are.
  for (const name of Object.keys(PRICE_LIMITS) as PriceField[]) {
    if (!formData.has(name)) continue;
    const [min, most] = PRICE_LIMITS[name];
    const max = name === "rate_single" ? RENT_MAX(house) : most;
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
  const upserts: { room_id: string; rate_single: number | null; rate_putra: number | null; rate_couple: number | null; reason: string | null; updated_at: string }[] = [];
  const clear: string[] = [];
  for (const id of ids) {
    const row = { room_id: id, rate_single: null as number | null, rate_putra: null as number | null, rate_couple: null as number | null, reason: null as string | null, updated_at: new Date().toISOString() };
    if (formData.get(`room:${id}:custom`) === "on") {
      for (const col of ["rate_single", "rate_putra", "rate_couple"] as const) {
        const raw = String(formData.get(`room:${id}:${col}`) ?? "").trim();
        if (!raw) continue;
        const v = parseRupiah(raw);
        const code = String(formData.get(`room:${id}:code`) ?? "");
        if (v == null || v < 100_000 || v > RENT_MAX(house)) {
          return { ok: false, error: t(`Harga kamar ${code} di luar batas wajar (Rp100.000–Rp${RENT_MAX(house).toLocaleString("id-ID")}).`, `Room ${code}'s price is outside the sensible range (Rp100.000–Rp${RENT_MAX(house).toLocaleString("id-ID")}).`), field: `room:${id}:${col}` };
        }
        row[col] = v;
      }
    }
    const reason = formData.get(`room:${id}:custom`) === "on" ? String(formData.get(`room:${id}:reason`) ?? "").trim().replace(/\s+/g, " ").slice(0, 80) : "";
    row.reason = reason || null;
    if (row.rate_single == null && row.rate_putra == null && row.rate_couple == null) clear.push(id);
    else upserts.push(row);
  }
  if (upserts.length) {
    const { error: e } = await supabase.from("room_rates").upsert(upserts);
    if (e) return { ok: false, error: t("Harga umum tersimpan, tapi harga per kamar gagal. Coba lagi.", "Kos prices saved, but room prices failed. Try again.") };
  }
  if (clear.length) await supabase.from("room_rates").delete().in("room_id", clear);

  revalidatePath("/", "layout");
  redirect(formData.get("finished") ? "/setup?step=3&kos=saved" : "/setup?step=4");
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
