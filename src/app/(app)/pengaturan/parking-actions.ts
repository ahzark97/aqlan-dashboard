"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n";
import { friendlyError } from "@/lib/db-errors";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";

export type ParkingState = { ok: string | null; error: string | null };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Owner only: is there parking, what may park, what it costs, how many fit.
export async function saveParking(_prev: ParkingState, formData: FormData): Promise<ParkingState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.") };
  // Blank = no limit.
  const limit = (name: string, max: number) => {
    const raw = String(formData.get(name) ?? "").trim();
    if (!raw) return null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 1 && n <= max ? n : undefined;
  };
  const perTenant = limit("per_tenant", 20);
  if (perTenant === undefined) return { ok: null, error: t("Batas per penghuni 1 sampai 20, atau kosongkan.", "The limit per tenant is 1 to 20, or leave it empty.") };
  const types: { id: string | null; name: string; fee: number; places: number | null }[] = [];
  for (const k of formData.getAll("key").map(String).slice(0, 8)) {
    const id = String(formData.get(`id_${k}`) ?? "");
    const name = String(formData.get(`name_${k}`) ?? "").trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 30 || name.includes(",")) return { ok: null, error: t("Nama jenis kendaraan 2–30 huruf, tanpa koma.", "A vehicle kind is 2–30 characters, without a comma.") };
    if (types.some((x) => x.name.toLowerCase() === name.toLowerCase())) return { ok: null, error: t(`"${name}" muncul dua kali.`, `"${name}" appears twice.`) };
    const fee = parseRupiah(formData.get(`fee_${k}`)) ?? 0;
    if (fee > 10_000_000) return { ok: null, error: t(`Biaya ${name} paling banyak Rp10.000.000.`, `The fee for ${name} is at most Rp10,000,000.`) };
    const places = limit(`places_${k}`, 999);
    if (places === undefined) return { ok: null, error: t(`Jumlah tempat ${name} 1 sampai 999, atau kosongkan.`, `Places for ${name} are 1 to 999, or leave it empty.`) };
    types.push({ id: UUID.test(id) ? id : null, name, fee, places });
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_parking", { p_on: formData.get("on") === "on", p_per_tenant: perTenant, p_types: types });
  if (error) return { ok: null, error: await friendlyError(error.message, t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.")) };
  revalidatePath("/", "layout");
  return { ok: t("Aturan parkir disimpan. Biaya berlaku mulai tagihan sewa berikutnya.", "Parking rules saved. Fees apply from the next rent bill."), error: null };
}
