"use server";

import { getT } from "@/lib/i18n";
import { friendlyError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";

export type CampaignState = { error: string | null; ok?: string; field?: string };

// Owner only: one promo for every current tenant (migration 0030).
export async function addCampaign(_prev: CampaignState, formData: FormData): Promise<CampaignState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa mengatur promo.", "Only an owner can set promos.") };

  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  const kind = String(formData.get("kind") ?? "");
  const start = String(formData.get("start") ?? "");
  const months = Number(formData.get("months"));
  if (name.length < 2 || name.length > 60) return { error: t("Beri nama promo, misalnya Promo Ramadan.", "Name the promo, e.g. Ramadan promo."), field: "c_name" };
  if (!["percent", "amount", "fixed_rate"].includes(kind)) return { error: t("Pilih jenis potongan.", "Choose the discount type.") };
  let value: number | null;
  if (kind === "percent") {
    value = Number(formData.get("percent"));
    if (!Number.isInteger(value) || value < 1 || value > 90) return { error: t("Persen potongan 1–90.", "Percent must be 1–90."), field: "c_percent" };
  } else {
    value = parseRupiah(formData.get("rupiah"));
    if (!value || value < 1000 || value > 50_000_000) return { error: t("Isi jumlah rupiah yang valid.", "Enter a valid rupiah amount."), field: "c_rupiah" };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return { error: t("Pilih tanggal mulai.", "Choose the start date."), field: "c_start" };
  if (!Number.isInteger(months) || months < 1 || months > 24) return { error: t("Lama promo 1–24 bulan.", "The promo lasts 1–24 months."), field: "c_months" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_rent_discount_campaign", {
    p_name: name, p_kind: kind, p_value: value, p_start: start, p_months: months,
  });
  if (error) return { error: await friendlyError(error.message, t("Gagal menyimpan promo. Coba lagi.", "Couldn't save the promo. Try again.")) };
  revalidatePath("/", "layout");
  const n = Number(data ?? 0);
  return {
    error: null,
    ok: n > 0
      ? t(`Promo dipasang untuk ${n} penghuni. Bisa dihapus satu per satu di halaman kamar.`, `Promo added for ${n} tenant${n === 1 ? "" : "s"}. Remove it per tenant on the room page.`)
      : t("Tidak ada penghuni yang bisa mendapat promo ini (tagihannya sudah dibayar atau promo melebihi sewa).", "No tenant could get this promo (bills already paid, or the promo is more than the rent)."),
  };
}
