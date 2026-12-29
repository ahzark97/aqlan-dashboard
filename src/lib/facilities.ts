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
// list; choosing one adds it there. The same for rooms, houses and the shared
// area: some kos have a kitchen in the room, others share it.
export const COMMON_ITEMS: { name: string; en: string }[] = ([
  ["Tempat tidur", "Bed frame"], ["Kasur", "Mattress"], ["Bantal", "Pillow"], ["Guling", "Bolster"], ["Sprei", "Bed sheet"], ["Lemari", "Wardrobe"],
  ["Meja", "Desk"], ["Kursi", "Chair"], ["Sofa", "Sofa"], ["Cermin", "Mirror"], ["Meja rias", "Dressing table"], ["Meja makan", "Dining table"],
  ["AC", "Air conditioner"], ["Kipas angin", "Fan"], ["Meteran listrik token", "Prepaid electricity meter"], ["Router WiFi", "WiFi router"], ["CCTV", "CCTV"], ["TV", "TV"], ["Exhaust fan", "Exhaust fan"],
  ["Shower", "Shower"], ["Toilet duduk", "Sitting toilet"], ["Toilet jongkok", "Squat toilet"], ["Wastafel", "Washbasin"], ["Water heater", "Water heater"], ["Bathtub", "Bathtub"], ["Rak tempat sabun", "Soap rack"], ["Jemuran handuk", "Towel rail"], ["Gantungan handuk", "Towel hook"], ["Ember", "Bucket"], ["Gayung", "Water scoop"],
  ["Kompor", "Stove"], ["Tabung gas", "Gas cylinder"], ["Kulkas", "Fridge"], ["Container kulkas", "Fridge containers"], ["Rice cooker", "Rice cooker"], ["Microwave", "Microwave"], ["Teko listrik", "Electric kettle"], ["Dispenser", "Water dispenser"],
  ["Panci", "Cooking pot"], ["Wajan", "Frying pan"], ["Piring dan mangkuk", "Plates and bowls"], ["Gelas", "Glasses"], ["Sendok dan garpu", "Spoons and forks"], ["Pisau dan talenan", "Knife and chopping board"],
  ["Rak piring", "Dish rack"], ["Bak cuci piring", "Kitchen sink"], ["Mesin cuci", "Washing machine"], ["Pompa air", "Water pump"], ["Toren air", "Water tank"],
  ["Jendela", "Window"], ["Gorden", "Curtain"], ["Kunci pintu", "Door key"], ["Kunci pagar", "Gate key"], ["Kartu akses", "Access card"],
  ["Keset", "Doormat"], ["Tempat sampah", "Rubbish bin"], ["Tempat sampah besar", "Large rubbish bin"], ["Ruang jemur", "Drying area"], ["Jemuran baju", "Clothes drying rack"], ["Rak sepatu", "Shoe rack"], ["Rak helm", "Helmet rack"], ["Alat kebersihan", "Cleaning supplies"], ["Alat pemadam api", "Fire extinguisher"], ["Baterai", "Batteries"], ["Pagar", "Fence"],
] as const).map(([name, en]) => ({ name, en }));
// What the owner's list doesn't have yet; "Kasur rebonit" counts as "Kasur",
// but "Kulkas bersama" or "Tempat sampah besar" is something else.
export const missingItems = (names: string[]) => {
  const have = names.map((n) => (n + " ").toLowerCase()).filter((n) => !/ (bersama|besar) $/.test(n));
  const exact = new Set(names.map((n) => n.toLowerCase()));
  return COMMON_ITEMS.filter((c) => !exact.has(c.name.toLowerCase()) && !have.some((n) => n.startsWith(c.name.toLowerCase() + " ")));
};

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

// The part of the room an item belongs to, read from its name, so it is right
// for the owner's own items too. In this order on the page; the first match wins.
const GROUPS: [RegExp, string, string][] = [
  [/\b(jendela|gorden|gordyn|tirai|vitrase|kunci (?:pintu|pagar|gerbang)|kartu akses|pintu|gembok|windows?|curtains?|doors?)\b/i, "Jendela dan pintu", "Windows and door"],
  [/\b(shower|toilet|kloset|closet|wc|wastafel|keran|kran|sabun|handuk|ember|gayung|water heater|pemanas air|bak mandi|bathtub|sikat|kamar mandi|towels?|bucket|bathroom)\b/i, "Kamar mandi", "Bathroom"],
  [/\b(tempat tidur|ranjang|dipan|kasur|springbed|spring bed|matras|bantal|guling|sprei|seprai|selimut|bed ?cover|lemari|safe|brankas|gantungan baju|hanger|bed|mattress|pillow|blanket|wardrobe)\b/i, "Tempat tidur dan lemari", "Bed and wardrobe"],
  [/\b(kulkas|kompor|dispenser|galon|mesin cuci|rice cooker|penanak|microwave|panci|wajan|penggorengan|piring|mangkuk|mangkok|gelas|cangkir|sendok|garpu|pisau|talenan|teko|ketel|blender|spatula|gas|pompa|toren|tangki|fridge|stove|pan|pot|plates?|bowls?|glass(?:es)?|spoons?|forks?|knife|kettle|sink|washing machine|pump|tank)\b/i, "Dapur, cuci dan air", "Kitchen, laundry and water"],
  [/\b(ac|kipas|kipas angin|meteran|listrik|lampu|stop ?kontak|saklar|colokan|tv|televisi|router|wifi|modem|cctv|setrika|fan|lamp|light|electric)\b/i, "Listrik dan AC", "Electrical and AC"],
  [/\b(meja|kursi|bangku|sofa|bean ?bag|rak buku|karpet|cermin|kaca rias|desk|table|chair|carpet|mirror)\b/i, "Meja dan kursi", "Desk and chair"],
  [/\b(keset|sampah|jemur|jemuran|rak|sapu|pel|alat|baterai|aki|batter(?:y|ies)|apar|pemadam|extinguisher|kebersihan|pagar|payung|obat|p3k|doormat|bin|rack|fence)\b/i, "Perlengkapan", "Supplies"],
];
const PAGE_ORDER = ["Tempat tidur dan lemari", "Meja dan kursi", "Listrik dan AC", "Kamar mandi", "Dapur, cuci dan air", "Jendela dan pintu", "Perlengkapan"];
export function groupOf(name: string): { id: string; en: string; order: number } {
  const hit = GROUPS.find(([re]) => re.test(name));
  return hit ? { id: hit[1], en: hit[2], order: PAGE_ORDER.indexOf(hit[1]) } : { id: "Lainnya", en: "Other", order: 99 };
}

// An item the owner typed in themselves (they get sort_order 900). Once none
// is left it isn't offered in "Tambah barang" any more; the usual ones stay.
export const isOwnItem = (t: { name: string; sort_order: number }) => t.sort_order >= 900 && !COMMON_ITEMS.some((c) => c.name.toLowerCase() === t.name.toLowerCase());

// Where an item's row is on its room page: /fasilitas/2-1#item-…
export const itemAnchor = (i: { id: string; type: { name: string } }) => (i.type.name === METER_NAME ? "meter" : i.type.name === AC_NAME ? "ac" : `item-${i.id}`);
