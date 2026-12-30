import { formatDate, rupiah, shortDate } from "./format";
import { waChat } from "./wa-link";

// The receipt of a day guest (docs/DAY-RENT-SPEC.md): its words, in Indonesian
// like every paper and message. Tested in tests/day-receipt.test.mjs.
export type DayPaid = { id: string; guest_name: string; people: number; start_date: string; days: number; rate: number; amount: number; paid_on: string; method: string; cancelled_on: string | null; kept: boolean; room: string };

export const lastDay = (start: string, days: number): string => new Date(Date.parse(start + "T00:00:00Z") + days * 864e5).toISOString().slice(0, 10);

// Between "Diterima dari" and the amount.
export const dayFacts = (d: DayPaid): [string, string][] => [
  ["Kamar", d.room],
  ["Masuk", formatDate(d.start_date)],
  ["Keluar", formatDate(lastDay(d.start_date, d.days))],
  ["Jumlah tamu", `${d.people} orang`],
  ...(d.cancelled_on ? [["Dibatalkan", `${formatDate(d.cancelled_on)}, uang tidak kembali`] as [string, string]] : []),
];
export const dayLine = (d: Pick<DayPaid, "days" | "rate">): string => `Sewa harian, ${d.days} hari x ${rupiah(d.rate)}`;

// What goes with the PDF on WhatsApp, and the chat to send it in.
export function dayMessage(d: { name: string; whatsapp: string; room: string; from: string; days: number; amount: number }): { text: string; chat: string } {
  const text = `Halo Kak ${d.name.trim().split(/\s+/)[0]}, terima kasih. Pembayaran sewa harian kamar ${d.room}, ${shortDate(d.from)} sampai ${shortDate(lastDay(d.from, d.days))} (${d.days} hari), sebesar ${rupiah(d.amount)} sudah kami terima. Kwitansinya terlampir ya 🙏`;
  return { text, chat: waChat(d.whatsapp, text) };
}
