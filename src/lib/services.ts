// Services (docs/SERVICES-SPEC.md). Presets only fill the dropdown and the
// name; the owner always types prices, vendors and prices and vendors themselves.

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

type Preset = { name: [string, string]; unit?: [string, string] };

// Building upkeep: money out. The owner types the usual price themselves.
export const UPKEEP_PRESETS: Preset[] = [
  { name: ["Kuras toren", "Water tank cleaning"] },
  { name: ["Pest control", "Pest control"] },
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
  // Metered water or power the tenant pays: record the reading each month.
  { name: ["Air (meteran)", "Water (metered)"], unit: ["m³", "m³"] },
  { name: ["Listrik (meteran)", "Electricity (metered)"], unit: ["kWh", "kWh"] },
];

// "4", "4,5": quantities in Indonesian style.
export function qtyText(q: number): string {
  return Number.isInteger(q) ? String(q) : String(q).replace(".", ",");
}
