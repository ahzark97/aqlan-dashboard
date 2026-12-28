import { TEMPLATES, fillTemplate } from "@/lib/templates";
export type Condition = "tersedia" | "rusak" | "perlu_perbaikan" | "perlu_penggantian" | "hilang";
export type EventType = "pembelian" | "pemeriksaan" | "perbaikan" | "penggantian";

// "Rusak" was dropped (owner request, migration 0014); the database refuses it.
// "Hilang" (missing) added in 0047.
export const CONDITIONS: Condition[] = ["tersedia", "perlu_perbaikan", "perlu_penggantian", "hilang"];

export const CONDITION_LABEL: Record<Condition, string> = {
  tersedia: "Baik",
  perlu_perbaikan: "Perbaikan",
  perlu_penggantian: "Diganti",
  hilang: "Hilang",
  rusak: "Rusak",
};

// Text colour + dot colour, used with StatusText-like markup.
export const CONDITION_TONE: Record<Condition, { text: string; dot: string; chip: string }> = {
  tersedia: { text: "text-emerald-700", dot: "bg-emerald-600", chip: "bg-brand text-cream" },
  perlu_perbaikan: { text: "text-gold-700", dot: "bg-gold-500", chip: "bg-gold-500 text-on-gold" },
  perlu_penggantian: { text: "text-gold-700", dot: "bg-gold-600", chip: "bg-brass-deep text-snow" },
  hilang: { text: "text-red-700", dot: "bg-red-600", chip: "bg-danger text-snow" },
  rusak: { text: "text-red-700", dot: "bg-red-600", chip: "bg-danger text-snow" },
};

export const EVENT_LABEL: Record<EventType, string> = {
  pembelian: "Pembelian",
  pemeriksaan: "Dicek",
  perbaikan: "Perbaikan",
  penggantian: "Penggantian",
};

export const SHARED_CODE = "bersama";

const CONDITION_EN: Record<Condition, string> = {
  tersedia: "Good",
  perlu_perbaikan: "Repair",
  perlu_penggantian: "Replace",
  hilang: "Missing",
  rusak: "Broken",
};
const EVENT_EN: Record<EventType, string> = {
  pembelian: "Purchase",
  pemeriksaan: "Checked",
  perbaikan: "Repair",
  penggantian: "Replacement",
};

export function conditionLabel(c: Condition, lang: "id" | "en" = "id"): string {
  return lang === "en" ? CONDITION_EN[c] : CONDITION_LABEL[c];
}
export function eventLabel(e: EventType, lang: "id" | "en" = "id"): string {
  return lang === "en" ? EVENT_EN[e] : EVENT_LABEL[e];
}

// Items most places have, offered in "Tambah barang" on top of the owner's own
// list; choosing one adds it there. `room` false = shared areas.
export const COMMON_ITEMS: { name: string; en: string; room: boolean; house?: boolean }[] = [
  ...([["Tempat tidur", "Bed frame"], ["Kasur", "Mattress"], ["Bantal", "Pillow"], ["Guling", "Bolster"], ["Sprei", "Bed sheet"], ["Lemari", "Wardrobe"], ["Meja", "Desk"], ["Kursi", "Chair"], ["AC", "Air conditioner"], ["Meteran listrik token", "Prepaid electricity meter"], ["Shower", "Shower"], ["Toilet duduk", "Sitting toilet"], ["Rak tempat sabun", "Soap rack"], ["Jemuran handuk", "Towel rail"], ["Gantungan handuk", "Towel hook"], ["Ember", "Bucket"], ["Gayung", "Water scoop"], ["Keset", "Doormat"], ["Tempat sampah", "Rubbish bin"], ["Jendela", "Window"], ["Gorden", "Curtain"], ["Kipas angin", "Fan"], ["Kunci pintu", "Door key"], ["Ruang jemur", "Drying area"]] as const).map(([name, en]) => ({ name, en, room: true })),
  // A whole house has its own kitchen, water and living room.
  ...([["Kulkas", "Fridge"], ["Kompor", "Stove"], ["Mesin cuci", "Washing machine"], ["Dispenser", "Water dispenser"], ["Sofa", "Sofa"], ["Rak sepatu", "Shoe rack"], ["Pompa air", "Water pump"], ["Toren air", "Water tank"], ["Pagar", "Fence"]] as const).map(([name, en]) => ({ name, en, room: true, house: true })),
  ...([["Kulkas bersama", "Shared fridge"], ["Router WiFi", "WiFi router"], ["CCTV", "CCTV"], ["Rak helm", "Helmet rack"], ["Dispenser", "Water dispenser"], ["Mesin cuci", "Washing machine"], ["Tempat sampah besar", "Large rubbish bin"], ["Rak sepatu", "Shoe rack"], ["Alat kebersihan", "Cleaning supplies"], ["Sofa", "Sofa"]] as const).map(([name, en]) => ({ name, en, room: false })),
];
// What the owner's list doesn't have yet; "Kasur rebonit" counts as "Kasur".
export const missingItems = (names: string[], shared: boolean, house: boolean) =>
  COMMON_ITEMS.filter((c) => c.room !== shared && (!c.house || house) && !names.some((n) => (n + " ").toLowerCase().startsWith(c.name.toLowerCase() + " ")));

// The two item types with extra tools: the AC is serviced every few months
// (Pengaturan → AC service), and each room's prepaid meter has a number for
// topping up tokens.
export const AC_NAME = "AC";
export const METER_NAME = "Meteran listrik token";

// Event types that count as an AC service (or a new AC).
const SERVICE_EVENTS: EventType[] = ["perbaikan", "penggantian", "pembelian"];

export function lastService(
  events: { event_type: EventType; event_date: string }[],
  purchasedOn: string | null,
): string | null {
  const dates = events.filter((e) => SERVICE_EVENTS.includes(e.event_type)).map((e) => e.event_date);
  if (purchasedOn) dates.push(purchasedOn);
  return dates.sort().at(-1) ?? null;
}

// ISO date plus whole months (end-of-month safe).
export function addMonths(iso: string, months: number): string {
  const d = new Date(iso + "T00:00:00Z");
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}

// WhatsApp message to the AC technician (Indonesian, like all WA texts).
export function technicianText(kos: string, places: string[], body: string = TEMPLATES.teknisi.body): string {
  return fillTemplate(body, { kos, tempat: places.join(", ") });
}
