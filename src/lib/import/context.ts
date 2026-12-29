import "server-only";
import { getCurrentUser } from "@/lib/auth";
import { defaultTerm, isHouse } from "@/lib/house";
import { todayJakarta } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import type { Context } from "./tenants";

// What the rows are checked against: the rooms, prices and plan of this kos.
export async function importContext(): Promise<Context> {
  const db = await createClient();
  const [{ plan }, house, months, { data: rooms }, { data: stays }, { data: kos }] = await Promise.all([
    getCurrentUser(), isHouse(), defaultTerm(),
    db.from("rooms").select("id, code, blocked_reason").order("code"),
    db.from("tenancies").select("room_id").in("status", ["active", "booked"]),
    db.from("property_settings").select("kos_types, rate_single, rate_putra, rate_couple").maybeSingle(),
  ]);
  const lived = new Set((stays ?? []).map((s) => s.room_id as string)), price = (v: unknown) => (Number(v) > 0 ? Number(v) : null);
  return {
    today: todayJakarta(), house, months,
    rooms: (rooms ?? []).map((r) => ({ code: String(r.code), free: !lived.has(r.id as string) && !r.blocked_reason })),
    roomsLeft: plan && !plan.comped && plan.plan === "free" ? Math.max(0, 10 - (rooms ?? []).length) : null, // private.plan_limit
    types: (kos?.kos_types ?? []) as string[],
    rent: { single: price(kos?.rate_single), putra: price(kos?.rate_putra), couple: price(kos?.rate_couple) },
  };
}
