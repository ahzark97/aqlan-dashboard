// Language switch (Slice 10). Every piece of interface text is written as a
// pair, t("Indonesian", "English"), right where it is used. Indonesian is
// the default. WhatsApp messages to tenants and the family group stay
// Indonesian whatever the setting.

export type Lang = "id" | "en";
export type T = (id: string, en: string) => string;

export const LANG_COOKIE = "lang";

export function makeT(lang: Lang): T {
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
