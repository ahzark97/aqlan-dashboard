import type { SupabaseClient } from "@supabase/supabase-js";
import type { Bank } from "@/lib/invoices";
import { loadTemplates } from "@/lib/templates";

// Extra ways to pay next to the main bank account (migration 0049), up to 2.
export type PayoutKind = "bank" | "ewallet" | "qris";
export type Payout = { id: string; kind: PayoutKind; name: string; number: string | null; holder: string | null };

// "DANA 0812… a.n. Rina", or for QRIS just the owner's note.
export function payoutLine(p: Pick<Payout, "kind" | "name" | "number" | "holder">): string {
  if (p.kind === "qris") return p.name;
  return [p.name, p.number, p.holder ? `a.n. ${p.holder}` : null].filter(Boolean).join(" ");
}

export async function listPayouts(supabase: SupabaseClient): Promise<Payout[]> {
  const { data } = await supabase.from("payout_accounts").select("id, kind, name, number, holder").order("sort_order").order("created_at");
  return (data ?? []) as Payout[];
}

// The main account from Pengaturan plus the extra ways to pay, for messages.
export async function loadBank(supabase: SupabaseClient): Promise<Bank & { guestRate: number | null; dp: number | null; warnDays: number | null }> {
  const [{ data: s }, extra, templates] = await Promise.all([
    supabase
      .from("property_settings")
      .select("property_name, bank_name, bank_account_number, bank_account_holder, guest_fee_per_night, booking_dp_amount, evict_warn_days")
      .maybeSingle(),
    listPayouts(supabase),
    loadTemplates(supabase),
  ]);
  return {
    name: s?.bank_name ?? null,
    number: s?.bank_account_number ?? null,
    holder: s?.bank_account_holder ?? null,
    kos: s?.property_name ?? null,
    extra: extra.map(payoutLine),
    templates,
    guestRate: s?.guest_fee_per_night == null ? null : Number(s.guest_fee_per_night),
    dp: s?.booking_dp_amount == null ? null : Number(s.booking_dp_amount),
    warnDays: s?.evict_warn_days == null ? null : Number(s.evict_warn_days),
  };
}
