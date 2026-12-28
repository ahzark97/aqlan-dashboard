import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/invoices";

// A tenant's friend or relative renting another room by the day (0077).
type Db = Awaited<ReturnType<typeof createClient>>;
export type DayRates = { one: number | null; two: number | null };
export type Stay = { id: string; start_date: string; nights: number; rate: number; note: string | null; room: string | null; people: number | null };

const day = (iso: string, add: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + add);
  return d.toISOString().slice(0, 10);
};

// Null until 0077 is in the database: the choice isn't shown then.
export async function loadDayRates(supabase: Db): Promise<DayRates | null> {
  const { data } = await supabase.from("property_settings").select("relative_day_rate_one, relative_day_rate_two").maybeSingle();
  if (!data) return null;
  const n = (v: unknown) => (v == null ? null : Number(v));
  return { one: n(data.relative_day_rate_one), two: n(data.relative_day_rate_two) };
}

// The latest guests of one tenant, in their own room or in another.
export async function loadStays(supabase: Db, tenancyId: string): Promise<Stay[]> {
  const latest = (columns: string) => supabase.from("guest_stays").select(columns).eq("tenancy_id", tenancyId).order("start_date", { ascending: false }).limit(6);
  const { data, error } = await latest("id, start_date, nights, rate, note, people, room:rooms(code)").is("cancelled_on", null);
  type Row = Omit<Stay, "room"> & { room?: { code: string } | null };
  const rows = (error ? (await latest("id, start_date, nights, rate, note")).data : data) as unknown as Row[] | null;
  return (rows ?? []).map((r) => ({ ...r, rate: Number(r.rate), people: r.people ?? null, room: r.room?.code ?? null }));
}

// Who is using this room by the day, now or next. Its status stays "Kosong":
// the database keeps new tenants out for those days.
export async function relativeIn(supabase: Db, roomId: string): Promise<{ from: string; until: string; people: number; tenant: string; code: string } | null> {
  const today = todayJakarta();
  const { data } = await supabase
    .from("guest_stays")
    .select("start_date, nights, people, tenancy:tenancies(tenant:tenants(full_name), room:rooms(code))")
    .eq("room_id", roomId)
    .is("cancelled_on", null)
    .gte("start_date", day(today, -31))
    .order("start_date");
  type Row = { start_date: string; nights: number; people: number; tenancy: { tenant: { full_name: string }; room: { code: string } } };
  const hit = ((data ?? []) as unknown as Row[]).find((s) => day(s.start_date, s.nights) > today);
  return hit ? { from: hit.start_date, until: day(hit.start_date, hit.nights), people: hit.people, tenant: hit.tenancy.tenant.full_name, code: hit.tenancy.room.code } : null;
}
