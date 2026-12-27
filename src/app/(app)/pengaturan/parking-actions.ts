"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n";
import { friendlyError } from "@/lib/db-errors";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { billsChanged, refreshRentFees } from "@/lib/open-rent";
import { parseRupiah } from "@/lib/format";

// ids: the saved kinds by form key, so a second save changes them instead of
// making them again.
export type ParkingState = { ok: string | null; error: string | null; ids?: Record<string, string> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Owner only: is there parking, what may park, what it costs, how many fit.
export async function saveParking(_prev: ParkingState, formData: FormData): Promise<ParkingState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.") };
  const on = formData.get("on") === "on";
  // Everything has to be filled in, unless there is no parking at all.
  const limit = (name: string, max: number) => {
    const raw = String(formData.get(name) ?? "").trim();
    if (!raw) return on ? undefined : null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 1 && n <= max ? n : undefined;
  };
  const perTenant = limit("per_tenant", 20);
  if (perTenant === undefined) return { ok: null, error: t("Isi maksimal kendaraan per penghuni, 1 sampai 20.", "Enter the most vehicles per tenant, 1 to 20.") };
  const keys = formData.getAll("key").map(String).slice(0, 8);
  if (on && !keys.length) return { ok: null, error: t("Tambahkan minimal satu jenis kendaraan.", "Add at least one kind of vehicle.") };
  const types: { id: string | null; name: string; fee: number; places: number | null }[] = [];
  for (const k of keys) {
    const id = String(formData.get(`id_${k}`) ?? "");
    const name = String(formData.get(`name_${k}`) ?? "").trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 30 || name.includes(",")) return { ok: null, error: t("Nama jenis kendaraan 2–30 huruf, tanpa koma.", "A vehicle kind is 2–30 characters, without a comma.") };
    if (types.some((x) => x.name.toLowerCase() === name.toLowerCase())) return { ok: null, error: t(`"${name}" muncul dua kali.`, `"${name}" appears twice.`) };
    const typed = parseRupiah(formData.get(`fee_${k}`));
    if (typed === null && on) return { ok: null, error: t(`Isi biaya ${name}. Tulis 0 kalau gratis.`, `Enter the fee for ${name}. Write 0 if it's free.`) };
    const fee = typed ?? 0;
    if (fee > 10_000_000) return { ok: null, error: t(`Biaya ${name} paling banyak Rp10.000.000.`, `The fee for ${name} is at most Rp10,000,000.`) };
    const places = limit(`places_${k}`, 999);
    if (places === undefined) return { ok: null, error: t(`Isi berapa ${name} yang muat, 1 sampai 999.`, `Enter how many ${name} fit, 1 to 999.`) };
    types.push({ id: UUID.test(id) ? id : null, name, fee, places });
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_parking", { p_on: on, p_per_tenant: perTenant, p_types: types });
  if (error) return { ok: null, error: await friendlyError(error.message, t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.")) };
  const { data: saved } = await supabase.from("vehicle_types").select("id, name");
  const idOf = new Map((saved ?? []).map((x) => [String(x.name).toLowerCase(), x.id as string]));
  // A kind that was removed and added again gets its vehicles back.
  await Promise.all([...idOf].map(([name, id]) => supabase.from("tenant_vehicles").update({ type_id: id }).is("type_id", null).ilike("kind", name.replace(/[%_\\]/g, "\\$&"))));
  const bills = await refreshRentFees(supabase);
  revalidatePath("/", "layout");
  return { ids: Object.fromEntries(keys.map((k, i) => [k, idOf.get(types[i].name.toLowerCase()) ?? ""])), ok: t("Aturan parkir disimpan. Biaya berlaku mulai tagihan sewa berikutnya.", "Parking rules saved. Fees apply from the next rent bill.") + billsChanged(t, bills), error: null };
}
