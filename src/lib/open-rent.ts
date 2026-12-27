import type { SupabaseClient } from "@supabase/supabase-js";
import type { T } from "@/lib/i18n-shared";

// Rent bills that are made but not paid at all follow a change in price.

// A new rent for one stay: the discount is worked out again and the monthly
// and parking fees on the bill stay. `from` narrows which bills (due date or
// month start). Returns false if a bill couldn't be changed.
export async function repriceOpenRent(supabase: SupabaseClient, tenancyId: string, from: { dueAfter: string } | { periodFrom: string }): Promise<boolean> {
  const all = supabase.from("invoices").select("id, period_index, fees_amount").eq("tenancy_id", tenancyId).eq("kind", "rent").eq("status", "unpaid");
  const { data: bills, error } = await ("dueAfter" in from ? all.gt("due_date", from.dueAfter) : all.gte("period_start", from.periodFrom));
  if (error) return false;
  for (const b of bills ?? []) {
    const { data } = await supabase.rpc("rent_after_discount", { p_tenancy_id: tenancyId, p_n: b.period_index }).maybeSingle();
    const r = data as { base: number | null; discount: number; label: string | null } | null;
    if (r?.base == null) return false;
    const off = Number(r.discount);
    const { error: e } = await supabase
      .from("invoices")
      .update({ amount: Number(r.base) - off + Number(b.fees_amount ?? 0), base_amount: off > 0 ? r.base : null, discount_amount: off, discount_label: off > 0 ? r.label : null })
      .eq("id", b.id);
    if (e) return false;
  }
  return true;
}

// Monthly fees, parking or vehicles changed. Returns how many bills changed;
// 0 too while 0069 isn't in the database (new bills then follow as before).
export async function refreshRentFees(supabase: SupabaseClient, tenancyId?: string): Promise<number> {
  const { data } = await supabase.rpc("refresh_rent_fees", { p_tenancy_id: tenancyId ?? null });
  return Number(data ?? 0);
}

export const billsChanged = (t: T, n: number) =>
  n > 0 ? t(` ${n} tagihan yang belum jatuh tempo ikut diperbarui.`, ` ${n} bill${n === 1 ? "" : "s"} not due yet updated too.`) : "";
