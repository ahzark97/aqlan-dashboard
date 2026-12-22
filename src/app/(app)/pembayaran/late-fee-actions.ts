"use server";

import { getT } from "@/lib/i18n";
import { friendlyError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type FeeState = { ok: string | null; error: string | null };
const UUID = /^[0-9a-f-]{36}$/i;

// Owner presses "Tagih denda": makes (or refreshes) the fee bill.
export async function chargeLateFee(rentInvoiceId: string): Promise<FeeState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!UUID.test(rentInvoiceId)) return { ok: null, error: t("Tagihan tidak dikenal.", "Unknown bill.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("charge_late_fee", { p_rent_invoice_id: rentInvoiceId });
  if (error) return { ok: null, error: await friendlyError(error.message, t("Denda gagal dibuat. Coba lagi.", "Couldn't charge the fee. Try again.")) };
  revalidatePath("/", "layout");
  return { ok: t("Denda ditagihkan.", "Fee charged."), error: null };
}

export async function waiveLateFee(feeId: string, _prev: FeeState, formData: FormData): Promise<FeeState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!UUID.test(feeId)) return { ok: null, error: t("Tagihan tidak dikenal.", "Unknown bill.") };
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 200);
  if (!reason) return { ok: null, error: t("Tulis alasan denda dihapus.", "Write why the fee is removed.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("waive_late_fee", { p_fee_id: feeId, p_reason: reason });
  if (error) return { ok: null, error: await friendlyError(error.message, t("Denda gagal dihapus. Coba lagi.", "Couldn't remove the fee. Try again.")) };
  revalidatePath("/", "layout");
  return { ok: t("Denda dihapus.", "Fee removed."), error: null };
}
