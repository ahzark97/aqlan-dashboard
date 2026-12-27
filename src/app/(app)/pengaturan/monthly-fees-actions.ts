"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { billsChanged, refreshRentFees } from "@/lib/open-rent";
import { parseRupiah } from "@/lib/format";

export type FeesState = { ok: string | null; error: string | null; ids?: Record<string, string> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Owner only: save the fixed monthly fees (0051, 0054). They are added to
// each new rent bill; bills already made keep what they had. Changes apply
// from the next rent bill.
export async function saveMonthlyFees(_prev: FeesState, formData: FormData): Promise<FeesState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.") };

  const keys = formData.getAll("key").map(String);
  if (keys.length > 8) return { ok: null, error: t("Maksimal 8 biaya bulanan.", "At most 8 monthly fees.") };
  const rows: { id: string | null; name: string; amount: number; all_rooms: boolean; active: boolean; rooms: string[]; sort_order: number }[] = [];
  const seen = new Set<string>();
  for (const [i, k] of keys.entries()) {
    const id = String(formData.get(`id_${k}`) ?? "");
    const name = String(formData.get(`name_${k}`) ?? "").trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 40) return { ok: null, error: t("Nama biaya 2–40 huruf, mis. \"Air\" atau \"Wifi\".", "Fee names are 2–40 characters, e.g. \"Water\" or \"Wifi\".") };
    if (seen.has(name.toLowerCase())) return { ok: null, error: t(`"${name}" muncul dua kali.`, `"${name}" appears twice.`) };
    seen.add(name.toLowerCase());
    // Parking has its own rules now; here it would be billed twice.
    if (!UUID.test(id) && /\b(parkir|parking)\b/i.test(name)) return { ok: null, error: t("Biaya parkir diatur di bagian Parkir dan kendaraan, supaya tidak tertagih dua kali.", "Set parking fees under Parking and vehicles, so they aren't billed twice.") };
    const amount = parseRupiah(formData.get(`amount_${k}`));
    if (!amount || amount <= 0 || amount > 10_000_000) return { ok: null, error: t(`Isi nominal ${name} (sampai Rp10.000.000).`, `Enter the amount for ${name} (up to Rp10,000,000).`) };
    const allRooms = formData.get(`scope_${k}`) !== "rooms";
    const rooms = allRooms ? [] : formData.getAll(`room_${k}`).map(String).filter((r) => UUID.test(r));
    if (!allRooms && !rooms.length) return { ok: null, error: t(`Pilih kamar untuk ${name}, atau pilih "Semua kamar".`, `Pick rooms for ${name}, or choose "All rooms".`) };
    rows.push({ id: UUID.test(id) ? id : null, name, amount, all_rooms: allRooms, active: formData.get(`active_${k}`) === "on", rooms, sort_order: (i + 1) * 10 });
  }

  const supabase = await createClient();
  const fail = { ok: null, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  const keep = rows.map((r) => r.id).filter((x): x is string => Boolean(x));
  const del = supabase.from("monthly_fees").delete();
  const { error: delErr } = keep.length ? await del.not("id", "in", `(${keep.join(",")})`) : await del.not("id", "is", null);
  if (delErr) return fail;
  const ids: Record<string, string> = {};
  for (const [i, r] of rows.entries()) {
    const fields = { name: r.name, amount: r.amount, all_rooms: r.all_rooms, active: r.active, sort_order: r.sort_order };
    let id = r.id;
    if (id) {
      const { error } = await supabase.from("monthly_fees").update(fields).eq("id", id);
      if (error) return fail;
    } else {
      const { data, error } = await supabase.from("monthly_fees").insert(fields).select("id").single();
      if (error || !data) return fail;
      id = data.id as string;
    }
    ids[keys[i]] = id;
    const { error: clearErr } = await supabase.from("monthly_fee_rooms").delete().eq("fee_id", id);
    if (clearErr) return fail;
    if (r.rooms.length) {
      const { error } = await supabase.from("monthly_fee_rooms").insert(r.rooms.map((room_id) => ({ fee_id: id, room_id })));
      if (error) return fail;
    }
  }
  const bills = await refreshRentFees(supabase);
  revalidatePath("/", "layout");
  return { ids, ok: t("Biaya bulanan disimpan. Berlaku mulai tagihan sewa berikutnya.", "Monthly fees saved. They apply from the next rent bill.") + billsChanged(t, bills), error: null };
}
