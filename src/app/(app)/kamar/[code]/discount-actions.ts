"use server";

import { getT } from "@/lib/i18n";
import { friendlyError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";
import { ROOM_CODE } from "@/lib/rooms";
import { isHouse, termOf } from "@/lib/house";
import { RENT_MAX, termText } from "@/lib/rent-term";

export type DiscountState = { error: string | null; ok?: string; field?: string };

const CODE = ROOM_CODE;
const UUID = /^[0-9a-f-]{36}$/i;

async function ownerOnly() {
  const user = await requireActiveUser();
  return user.profile.role === "owner";
}

// Owner only: a rent discount for months of this tenancy (migration 0028).
export async function addDiscount(code: string, tenancyId: string, _prev: DiscountState, formData: FormData): Promise<DiscountState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mengatur potongan sewa.", "Only an owner can set rent discounts.") };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };

  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  const kind = String(formData.get("kind") ?? "");
  const from = Number(formData.get("from"));
  const months = Number(formData.get("months"));
  if (name.length < 2 || name.length > 60) return { error: t("Beri nama potongan, misalnya Promo Ramadan.", "Name the discount, e.g. Ramadan promo."), field: "name" };
  if (!["percent", "amount", "fixed_rate"].includes(kind)) return { error: t("Pilih jenis potongan.", "Choose the discount type."), field: "kind" };
  let value: number | null;
  if (kind === "percent") {
    value = Number(String(formData.get("percent") ?? "").replace(",", "."));
    if (!Number.isInteger(value) || value < 1 || value > 90) return { error: t("Persen potongan 1–90.", "Percent must be 1–90."), field: "percent" };
  } else {
    value = parseRupiah(formData.get("rupiah"));
    if (!value || value < 1000 || value > RENT_MAX(await isHouse())) return { error: t("Isi jumlah rupiah yang valid.", "Enter a valid rupiah amount."), field: "rupiah" };
  }
  if (!Number.isInteger(from) || from < 1) return { error: t("Pilih bulan mulai.", "Choose the first month."), field: "from" };
  if (!Number.isInteger(months) || months < 1 || months > 24) return { error: t("Lama potongan 1–24 bulan.", "The discount lasts 1–24 months."), field: "months" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_rent_discount", {
    p_tenancy_id: tenancyId, p_name: name, p_kind: kind, p_value: value, p_from: from, p_months: months,
  });
  if (error) return { error: await friendlyError(error.message, t("Gagal menyimpan potongan. Coba lagi.", "Couldn't save the discount. Try again.")) };
  revalidatePath("/", "layout");
  const n = Number(data ?? 0);
  return {
    error: null,
    ok: n > 0
      ? t(`Potongan disimpan. ${n} tagihan yang belum dibayar ikut diperbarui.`, `Discount saved. ${n} unpaid bill${n === 1 ? "" : "s"} updated.`)
      : t("Potongan disimpan. Tagihan berikutnya akan memakai potongan ini.", "Discount saved. Upcoming bills will use it."),
  };
}

export async function removeDiscount(code: string, discountId: string): Promise<DiscountState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mengatur potongan sewa.", "Only an owner can set rent discounts.") };
  if (!CODE.test(code) || !UUID.test(discountId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_rent_discount", { p_id: discountId });
  if (error) return { error: await friendlyError(error.message, t("Gagal menghapus potongan. Coba lagi.", "Couldn't remove the discount. Try again.")) };
  revalidatePath("/", "layout");
  return { error: null, ok: t("Potongan dihapus. Tagihan yang belum dibayar kembali ke harga normal.", "Discount removed. Unpaid bills are back to the normal price.") };
}

export type PrepayQuote = { firstDue: string; lastDue: string; normal: number; discount: number; total: number };
export type PrepayState = { error: string | null; ok?: string; quote?: PrepayQuote; months?: number };

// Owner only: preview N months ahead (nothing is saved).
export async function quotePrepay(code: string, tenancyId: string, months: number): Promise<PrepayState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mencatat bayar di muka.", "Only an owner can record prepayments.") };
  if (!CODE.test(code) || !UUID.test(tenancyId) || !Number.isInteger(months) || months < 2 || months > 24) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("prepay_quote", { p_tenancy_id: tenancyId, p_months: months }).single();
  if (error || !data) return { error: await friendlyError(error?.message ?? "", t("Gagal menghitung. Coba lagi.", "Couldn't calculate. Try again.")) };
  const q = data as { first_due: string; last_due: string; normal: number; discount: number; total: number };
  return {
    error: null,
    months,
    quote: { firstDue: q.first_due, lastDue: q.last_due, normal: Number(q.normal), discount: Number(q.discount), total: Number(q.total) },
  };
}

// Owner only: record N months paid ahead (bills made and marked paid).
export async function recordPrepay(code: string, tenancyId: string, _prev: PrepayState, formData: FormData): Promise<PrepayState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mencatat bayar di muka.", "Only an owner can record prepayments.") };
  const months = Number(formData.get("months"));
  const paidOn = String(formData.get("paid_on") ?? "");
  const reference = String(formData.get("reference") ?? "").trim().slice(0, 80);
  if (!CODE.test(code) || !UUID.test(tenancyId) || !Number.isInteger(months) || months < 2 || months > 24) return { error: t("Data tidak dikenal.", "Unknown record.") };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn)) return { error: t("Isi tanggal transfer.", "Enter the transfer date.") };
  if (formData.get("no_refund") !== "on") return { error: t("Centang bahwa uang bayar di muka tidak dikembalikan.", "Tick that prepaid money is not refunded.") };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_prepayment", {
    p_tenancy_id: tenancyId, p_months: months, p_paid_on: paidOn, p_reference: reference || null,
  });
  if (error) return { error: await friendlyError(error.message, t("Gagal mencatat. Coba lagi.", "Couldn't record it. Try again.")) };
  revalidatePath("/", "layout");
  const total = Number(data ?? 0);
  const { months: term } = await termOf(tenancyId);
  const long = term === 1 ? t(`${months} bulan`, `${months} months`) : termText(months * term, t);
  const rp = new Intl.NumberFormat("id-ID").format(total);
  return { error: null, ok: t(`Tercatat: ${long} lunas, total Rp${rp}.`, `Recorded: ${long} paid, total Rp${rp}.`) };
}
