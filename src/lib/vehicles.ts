import type { SupabaseClient } from "@supabase/supabase-js";

// Tenants' vehicles and the kos's parking rules (migration 0065).
export type VehicleType = { id: string; name: string; fee: number; places: number | null };
export type Parking = { on: boolean; perTenant: number | null; types: VehicleType[] };
export type Vehicle = { id: string | null; typeId: string | null; kind: string; plate: string; note: string };

// null until 0065 is in the database: the fields then stay hidden.
export async function loadParking(supabase: SupabaseClient): Promise<Parking | null> {
  const [{ data: s, error }, { data: types }] = await Promise.all([
    supabase.from("property_settings").select("has_parking, vehicles_per_tenant").maybeSingle(),
    supabase.from("vehicle_types").select("id, name, monthly_fee, places").order("sort_order").order("name"),
  ]);
  if (error || !s) return null;
  return {
    on: Boolean(s.has_parking),
    perTenant: s.vehicles_per_tenant,
    types: (types ?? []).map((t) => ({ id: t.id, name: t.name, fee: Number(t.monthly_fee), places: t.places })),
  };
}

export async function loadVehicles(supabase: SupabaseClient, tenantId: string): Promise<Vehicle[]> {
  const { data } = await supabase.from("tenant_vehicles").select("id, type_id, kind, plate, note").eq("tenant_id", tenantId).order("created_at");
  return (data ?? []).map((v) => ({ id: v.id, typeId: v.type_id, kind: v.kind, plate: v.plate ?? "", note: v.note ?? "" }));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A vehicle that is noted has to be complete; "-" stands for no plate.
export const vehiclesIncomplete = (rows: { plate: string; note: string }[] | null) => Boolean(rows?.some((r) => !r.plate || !r.note));

// The form sends the vehicles as one JSON field. null: the form had none, so
// leave what is saved alone.
export function readVehicles(formData: FormData) {
  const raw = formData.get("vehicles");
  if (typeof raw !== "string") return null;
  let rows: unknown;
  try {
    rows = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(rows)) return null;
  const id = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : null);
  return rows.slice(0, 20).map((r) => ({
    id: id(r?.id),
    type_id: id(r?.typeId),
    plate: String(r?.plate ?? "").trim().replace(/\s+/g, " ").slice(0, 15),
    note: String(r?.note ?? "").trim().slice(0, 60),
  }));
}
