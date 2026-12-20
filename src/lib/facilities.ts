export type Condition = "tersedia" | "rusak" | "perlu_perbaikan" | "perlu_penggantian";
export type EventType = "pembelian" | "pemeriksaan" | "perbaikan" | "penggantian";

export const CONDITIONS: Condition[] = ["tersedia", "perlu_perbaikan", "perlu_penggantian", "rusak"];

export const CONDITION_LABEL: Record<Condition, string> = {
  tersedia: "Baik",
  perlu_perbaikan: "Perlu perbaikan",
  perlu_penggantian: "Perlu diganti",
  rusak: "Rusak",
};

// Text colour + dot colour, used with StatusText-like markup.
export const CONDITION_TONE: Record<Condition, { text: string; dot: string; chip: string }> = {
  tersedia: { text: "text-emerald-700", dot: "bg-emerald-600", chip: "bg-emerald-700 text-cream" },
  perlu_perbaikan: { text: "text-gold-700", dot: "bg-gold-500", chip: "bg-gold-500 text-white" },
  perlu_penggantian: { text: "text-gold-700", dot: "bg-gold-600", chip: "bg-gold-700 text-white" },
  rusak: { text: "text-red-700", dot: "bg-red-600", chip: "bg-red-700 text-white" },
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
  perlu_perbaikan: "Needs repair",
  perlu_penggantian: "Needs replacing",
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
