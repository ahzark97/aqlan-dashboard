import { terbilang } from "@/lib/terbilang";

// The receipt anyone can make (/kwitansi-kos). Tested in tests/free-tools.test.mjs.
export type Receipt = { no: string; kos: string; from: string; amount: number; what: string; date: string; method: string; by: string };

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const dateText = (iso: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m && MONTHS[Number(m[2]) - 1] ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "";
};
export const amountText = (n: number): string => `Rp${n.toLocaleString("id-ID")}`;
export const wordsText = (n: number): string => { const s = n > 0 ? terbilang(n) : ""; return s && s[0].toUpperCase() + s.slice(1); };
// A number to tell receipts apart: the date and the room.
export const receiptNo = (iso: string, room: string): string => `KW-${iso.replace(/-/g, "")}${room.trim() ? "-" + room.trim().replace(/[^A-Za-z0-9]+/g, "") : ""}`;
export const receiptMessage = (r: Receipt): string =>
  `Halo Kak ${r.from || "…"}, terima kasih. Pembayaran ${r.what || "sewa"} sebesar ${amountText(r.amount)} sudah kami terima${r.date ? ` tanggal ${dateText(r.date)}` : ""}. Kwitansinya terlampir ya 🙏`;
