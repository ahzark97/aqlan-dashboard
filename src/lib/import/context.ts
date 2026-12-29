import "server-only";
import { getCurrentUser } from "@/lib/auth";
import { defaultTerm, isHouse } from "@/lib/house";
import { todayJakarta } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import { COMMON_ITEMS } from "@/lib/facilities";
import { costKey, itemKey, type ImportContext, type KindId, type Known } from "./kinds";

type Db = Awaited<ReturnType<typeof createClient>>;
// Only what this kind of list needs: a second look at what is already there.
async function known(db: Db, kind: KindId): Promise<Known> {
  if (kind === "past") {
    const { data } = await db.from("tenancies").select("start_date, end_date, room:rooms!inner(code)").neq("status", "cancelled").limit(5000);
    return { stays: ((data ?? []) as unknown as { start_date: string; end_date: string | null; room: { code: string } }[]).map((s) => ({ room: s.room.code, start: s.start_date, end: s.end_date })) };
  }
  if (kind === "costs") {
    const page = (n: number) => db.from("expenses").select("paid_on, amount, description").not("paid_on", "is", null).order("id").range(n * 1000, n * 1000 + 999);
    const [{ data: kinds }, ...paid] = await Promise.all([db.from("expense_categories").select("name, builtin").order("sort_order"), page(0), page(1), page(2)]);
    return { categories: (kinds ?? []) as { name: string; builtin: string | null }[], costs: paid.flatMap((p) => p.data ?? []).map((e) => costKey(String(e.paid_on), Number(e.amount), String(e.description))) };
  }
  if (kind === "items") {
    const [{ data: types }, { data: there }] = await Promise.all([db.from("facility_types").select("name").order("sort_order"), db.from("facility_items").select("location_note, room:rooms(code), type:facility_types!inner(name)").limit(5000)]);
    return { types: (types ?? []).map((x) => String(x.name)), common: COMMON_ITEMS, items: ((there ?? []) as unknown as { location_note: string | null; room: { code: string } | null; type: { name: string } }[]).map((i) => itemKey(i.type.name, i.room?.code ?? i.location_note ?? "")) };
  }
  return {};
}

// What the rows are checked against: the rooms, prices and plan of this kos.
export async function importContext(kind: KindId): Promise<ImportContext> {
  const db = await createClient();
  const [more, { plan }, house, months, { data: rooms }, { data: stays }, { data: kos }] = await Promise.all([
    known(db, kind),
    getCurrentUser(), isHouse(), defaultTerm(),
    db.from("rooms").select("id, code, blocked_reason").order("code"),
    db.from("tenancies").select("room_id").in("status", ["active", "booked"]),
    db.from("property_settings").select("kos_types, rate_single, rate_putra, rate_couple").maybeSingle(),
  ]);
  const lived = new Set((stays ?? []).map((s) => s.room_id as string)), price = (v: unknown) => (Number(v) > 0 ? Number(v) : null);
  return {
    ...more, today: todayJakarta(), house, months,
    rooms: (rooms ?? []).map((r) => ({ code: String(r.code), free: !lived.has(r.id as string) && !r.blocked_reason })),
    roomsLeft: plan && !plan.comped && plan.plan === "free" ? Math.max(0, 10 - (rooms ?? []).length) : null, // private.plan_limit
    types: (kos?.kos_types ?? []) as string[],
    rent: { single: price(kos?.rate_single), putra: price(kos?.rate_putra), couple: price(kos?.rate_couple) },
  };
}
