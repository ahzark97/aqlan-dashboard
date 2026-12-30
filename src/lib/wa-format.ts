// One way to write times and amounts in WhatsApp messages: 17.00 and 10.000,
// however they were typed ("5 sore", "17:00", "70rb", "50000").
import { rupiah } from "./format";

const PART = "pagi|siang|sore|malam|am|pm";
const CLOCK = `(\\d{1,2})(?:[.:](\\d{2}))?(?!\\d)(?:\\s*(${PART})\\b)?`;
const RANGE = `${CLOCK}(?:(\\s*(?:-|–|sampai|s/d|sd)\\s*)${CLOCK})?`;

function clock(h: string, m: string | undefined, part: string | undefined): string | null {
  let hour = Number(h);
  const minute = Number(m ?? 0);
  if (hour > 24 || minute > 59) return null;
  const p = part?.toLowerCase();
  if (hour === 12 && (p === "malam" || p === "am" || p === "pagi")) hour = 0;
  else if (hour < 12 && (p === "sore" || p === "pm" || (p === "malam" && hour >= 6) || (p === "siang" && hour < 10))) hour += 12;
  return `${String(hour % 24).padStart(2, "0")}.${String(minute).padStart(2, "0")}`;
}
// "4-5 sore": the word counts for both.
function range(all: string, h1: string, m1?: string, p1?: string, sep?: string, h2?: string, m2?: string, p2?: string): string {
  const a = clock(h1, m1, p1 ?? p2);
  if (a === null) return all;
  if (!sep || !h2) return a;
  const b = clock(h2, m2, p2 ?? p1);
  return b === null ? all : a + sep + b;
}

// The "Jam" field: every number in it is a time. "jam" is already in the message.
export const tidyTime = (text: string): string =>
  text.trim().replace(/^(?:jam|pukul)\s+/i, "").replace(/\b([01]\d|2[0-3])([0-5]\d)\b/g, "$1.$2").replace(new RegExp(`(?<![\\d.:])${RANGE}`, "gi"), range);

const UNIT: Record<string, number> = { rb: 1e3, ribu: 1e3, k: 1e3, jt: 1e6, juta: 1e6 };
const dots = (n: number) => n.toLocaleString("id-ID");
function amount(digits: string, unit?: string): number | null {
  if (unit) return Math.round(Number(digits.replace(",", ".")) * UNIT[unit.toLowerCase()]) || null;
  return /^(?:\d+|\d{1,3}(?:[.,]\d{3})+)$/.test(digits) ? Number(digits.replace(/[.,]/g, "")) : null;
}

// Free text: only what is clearly an amount or a time. Phone, account and meter
// numbers, and "2 malam" (nights), stay as they are.
export const tidyNote = (text: string): string =>
  text
    .replace(/\bRp\.?\s*(\d+(?:[.,]\d+)*)(?:\s*(rb|ribu|k|jt|juta)\b)?/gi, (all, d: string, u?: string) => {
      const n = amount(d, u);
      return n === null ? all : rupiah(n);
    })
    .replace(/(?<![\w.,:/-])(\d+(?:[.,]\d+)?)\s*(rb|ribu|jt|juta)\b/gi, (all, d: string, u: string) => {
      const n = amount(d, u);
      return n === null ? all : dots(n);
    })
    .replace(/(?<![\w.,:/+-])([1-9]\d{1,4}000)(?![\w/-]|[.,:]\d)/g, (_, d: string) => dots(Number(d)))
    .replace(new RegExp(`\\b(jam|pukul)(\\s+)${RANGE}(?!\\s*(?:hari|orang|kali|x)\\b)`, "gi"), (all, word: string, gap: string, ...r: string[]) => {
      const [h1, m1, p1, sep, h2, m2, p2] = r;
      const out = range("", h1, m1, p1, sep, h2, m2, p2);
      return out ? word + gap + out : all;
    })
    .replace(new RegExp(`(?<![\\w.,:/])(\\d{1,2}):(\\d{2})(?![\\d:])(?:\\s*(${PART})\\b)?`, "gi"), (all, h: string, m: string, p?: string) => clock(h, m, p) ?? all);
