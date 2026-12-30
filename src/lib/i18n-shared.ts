// Language switch (Slice 10). Every piece of interface text is written as a
// pair, t("Indonesian", "English"), right where it is used. Indonesian is
// the default. WhatsApp messages to tenants and the family group stay
// Indonesian whatever the setting.

export type Lang = "id" | "en";
export type T = (id: string, en: string) => string;

export const LANG_COOKIE = "lang";
// "1" while this browser is signed in to a kontrakan; kept right by LangProvider.
export const HOUSE_COOKIE = "kozin-rumah";

// A kontrakan rents out houses, not rooms (docs/KONTRAKAN-SPEC.md): the same
// texts, with those words changed. "Kamar mandi" and "kamar tidur" stay,
// and so does the fill-in {kamar} of a message.
const HOUSE_WORDS: Record<Lang, [RegExp, string | ((all: string, first: string) => string)][]> = {
  id: [[/\bKamar\b(?! (?:mandi|tidur))/g, "Rumah"], [/(?<!\{)\bkamar\b(?! (?:mandi|tidur))/g, "rumah"], [/\b([Kk])amarnya\b/g, (_, k: string) => (k === "K" ? "Rumahnya" : "rumahnya")], [/\bData Kos\b/g, "Data Kontrakan"], [/\bProfil kos\b/g, "Profil kontrakan"], [/\b([Pp])enjaga kos\b/g, "$1enjaga"], [/\bkos (Anda|ini)\b/g, "kontrakan $1"], [/\bKos ini\b/g, "Kontrakan ini"], [/\baturan kos\b/g, "aturan kontrakan"], [/\bAtur kos\b/g, "Atur kontrakan"]],
  en: [[/\bRoom(s?)\b/g, "House$1"], [/\broom(s?)\b/g, "house$1"], [/\bKos Details\b/g, "Rental Details"], [/\b([Yy]our|[Tt]his) kos\b/g, "$1 rental"]],
};
export const houseWords = (text: string, lang: Lang = "id") => HOUSE_WORDS[lang].reduce((s, [from, to]) => (typeof to === "string" ? s.replace(from, to) : s.replace(from, to)), text);

// An agent commission is stored as "…: penghuni kamar 2-1"; a kontrakan has houses.
export const costText = (text: string, category: string, house: boolean) => (house && category === "komisi" ? houseWords(text) : text);

export function makeT(lang: Lang, house = false): T {
  if (house) return (id, en) => houseWords(lang === "en" ? en : id, lang);
  return lang === "en" ? (_id, en) => en : (id) => id;
}

export function isLang(v: unknown): v is Lang {
  return v === "id" || v === "en";
}

export function locale(lang: Lang): string {
  return lang === "en" ? "en-GB" : "id-ID";
}

// Words that come from the database and appear on many pages.
const EN_WORDS: Record<string, string> = {
  // bill status
  Lunas: "Paid",
  Batal: "Cancelled",
  Terlambat: "Late",
  "Kurang bayar": "Part paid",
  "Belum bayar": "Unpaid",
  // room status
  Kosong: "Empty",
  Terisi: "Occupied",
  Dipesan: "Booked",
  Keluarga: "Family",
  Perbaikan: "Repair",
  // bill kinds
  Sewa: "Rent",
  Deposit: "Deposit",
  "Biaya tamu": "Guest fee",
  Denda: "Late fee",
  Layanan: "Service",
  "Biaya bulanan": "Monthly fee",
  "Perawatan gedung": "Building upkeep",
  Lainnya: "Other",
};

export function word(id: string, lang: Lang): string {
  return lang === "en" ? EN_WORDS[id] ?? id : id;
}

// A stored name with an optional English version (facility types, bills).
export function named(id: string, en: string | null | undefined, lang: Lang): string {
  return lang === "en" && en ? en : id;
}

// The language of a first visit, before anyone taps ID/EN: English only for a
// person abroad whose browser doesn't list Indonesian. Many Indonesians keep
// their phone in English, so a phone's language alone says too little. Bots
// (Google, link previews) get Indonesian.
export function firstLang(accept: string | null, country: string | null, agent: string | null): Lang {
  const speaks = (accept ?? "").split(",").map((x) => x.trim().slice(0, 3).toLowerCase().replace(/[^a-z].*$/, "")).filter(Boolean);
  if (!speaks.length || !country || country.toUpperCase() === "ID") return "id";
  if (speaks.some((l) => ["id", "in", "jv", "su", "min", "ban"].includes(l))) return "id";
  return /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack/i.test(agent ?? "") ? "id" : "en";
}

// Netlify's guess of the visitor's country; nothing is stored.
export function countryOf(geo: string | null, plain: string | null): string | null {
  if (plain) return plain;
  if (!geo) return null;
  try {
    return (JSON.parse(atob(geo)) as { country?: { code?: string } }).country?.code ?? null;
  } catch {
    return null;
  }
}
