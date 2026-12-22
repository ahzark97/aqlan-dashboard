// Services (docs/SERVICES-SPEC.md). Presets only fill the dropdown and the
// name; the owner always types prices, vendors and schedules themselves.

export type ServiceKind = "upkeep" | "tenant";

export type Service = {
  id: string;
  kind: ServiceKind;
  name: string;
  vendor_name: string | null;
  vendor_phone: string | null;
  repeat_months: number | null;
  unit_price: number | null;
  unit_label: string | null;
  active: boolean;
  sort: number;
};

export const SERVICE_COLUMNS = "id, kind, name, vendor_name, vendor_phone, repeat_months, unit_price, unit_label, active, sort";

type Preset = { name: [string, string]; unit?: [string, string]; repeat?: number };

// Building upkeep: money out. A suggested repeat only pre-fills the form.
export const UPKEEP_PRESETS: Preset[] = [
  { name: ["Kuras toren", "Water tank cleaning"], repeat: 6 },
  { name: ["Pest control", "Pest control"], repeat: 3 },
  { name: ["Perbaikan listrik", "Electrical repairs"] },
  { name: ["Perbaikan pipa / ledeng", "Plumbing repairs"] },
  { name: ["Cat kamar", "Room painting"] },
];

// Tenant services: billed to the tenant through Kozin.
export const TENANT_PRESETS: Preset[] = [
  { name: ["Isi galon", "Gallon water refill"], unit: ["galon", "gallon"] },
  { name: ["Isi gas", "Gas refill"], unit: ["tabung", "cylinder"] },
  { name: ["Laundry kiloan antar-jemput", "Laundry pick-up & drop-off"], unit: ["kg", "kg"] },
  { name: ["Deep cleaning kamar", "Room deep cleaning"], unit: ["kali", "time"] },
];

// The next date a repeating upkeep service is due, from the last time it was
// done (or null when it has never been done or doesn't repeat).
export function nextDue(lastDone: string | null, repeatMonths: number | null): string | null {
  if (!lastDone || !repeatMonths) return null;
  const d = new Date(lastDone + "T00:00:00Z");
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + repeatMonths);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}

// "4", "4,5": quantities in Indonesian style.
export function qtyText(q: number): string {
  return Number.isInteger(q) ? String(q) : String(q).replace(".", ",");
}
