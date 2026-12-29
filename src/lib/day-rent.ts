import "server-only";
import type { createClient } from "@/lib/supabase/server";

// An empty room by the day for someone who isn't a tenant (0095,
// docs/DAY-RENT-SPEC.md). Everything here is empty until 0095 is in the database.
type Db = Awaited<ReturnType<typeof createClient>>;
export type DayRent = { on: boolean; one: number | null; two: number | null };
export type DayGuest = { id: string; room_id: string; guest_name: string; whatsapp: string; people: number; start_date: string; days: number };
export type DayMoney = { id: string; amount: number; ktp_path: string | null };

const num = (v: unknown) => (v == null ? null : Number(v));
export async function loadDayRent(supabase: Db): Promise<DayRent | null> {
  const { data } = await supabase.from("property_settings").select("day_rent_on, day_rate_one, day_rate_two").maybeSingle();
  return typeof data?.day_rent_on === "boolean" ? { on: data.day_rent_on, one: num(data.day_rate_one), two: num(data.day_rate_two) } : null;
}

// Guests who are in a room on or after `from`. Nothing for a cleaner.
export async function dayGuests(supabase: Db, from: string): Promise<DayGuest[]> {
  const { data } = await supabase.rpc("day_guests", { p_from: from });
  return (data ?? []) as DayGuest[];
}

// What was paid between two dates, for the reports. A cancelled stay counts
// only when the owner kept the money.
export type DayIncome = { paid_on: string; amount: number; method: string; guest_name: string; start_date: string; days: number; room: { code: string } };
export async function dayIncome(supabase: Pick<Db, "from">, from: string, to: string): Promise<DayIncome[]> {
  const { data } = await supabase.from("day_rents").select("paid_on, amount, method, guest_name, start_date, days, room:rooms!inner(code)").or("cancelled_on.is.null,kept.is.true").gte("paid_on", from).lte("paid_on", to);
  return ((data ?? []) as unknown as DayIncome[]).map((d) => ({ ...d, amount: Number(d.amount) }));
}
