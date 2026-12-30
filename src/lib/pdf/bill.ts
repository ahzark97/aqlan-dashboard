import "server-only";
import { formatDate, rupiah } from "@/lib/format";
import { invoiceTitle, type InvoiceRow } from "@/lib/invoices";
import { billLines, type Line } from "@/lib/bill-lines";
import { dayFacts, dayLine, type DayPaid } from "@/lib/day-receipt";
import { methodName } from "@/lib/pay-methods";
import { terbilang } from "@/lib/terbilang";
import { GOLD, INK, LINE, MINT, MUTED, RED, Sheet, TEAL, WHITE, embed, newPdf, wrap, type Kit } from "./kit";

// The two papers a tenant gets: a bill (tagihan) and a receipt (kwitansi).
// One A5 page each, in Indonesian like the WhatsApp messages.

export type Issuer = {
  kos: string;
  logo: Uint8Array | null;
  signature: Uint8Array | null;
  signer: string;
  // "BCA 123 a.n. Rina", "DANA 0812…": every way to pay.
  payTo: string[];
};
export type Receipt = { id: string; amount: number; paid_on: string; method: string; method_label: string | null; payer_name: string | null; paidSoFar: number };

const W = 420, H = 595, M = 32, R = W - M;

const short = (id: string) => id.replace(/-/g, "").slice(0, 6).toUpperCase();
export const receiptNumber = (p: Pick<Receipt, "id" | "paid_on">) => `KW-${p.paid_on.replace(/-/g, "")}-${short(p.id)}`;
export const billNumber = (inv: Pick<InvoiceRow, "id" | "due_date">) => `TG-${inv.due_date.replace(/-/g, "")}-${short(inv.id)}`;

// A long bill (many fees or ways to pay) gets a longer page, not an overlap.
async function head(kit: Kit, from: Issuer, title: string, number: string, extra: number, height = H): Promise<{ s: Sheet; y: number }> {
  const s = new Sheet(kit.doc.addPage([W, height + Math.max(0, extra)]));
  s.box(0, 0, W, 6, TEAL);
  const logo = await embed(kit.doc, from.logo, 320);
  const left = logo ? M + s.image(logo, M, 28, 92, 42) + 12 : M;
  const names = wrap(kit.bold, from.kos, 14, R - 120 - left, 2);
  names.forEach((l, i) => s.text(l, left, (names.length > 1 ? 45 : 54) + i * 16, { font: kit.bold, size: 14 }));
  s.text(title, R, 46, { font: kit.bold, size: 17, color: TEAL, align: "right" });
  s.text(number, R, 61, { font: kit.font, size: 8, color: MUTED, align: "right" });
  s.rule(M, 84, R - M);
  return { s, y: 106 };
}

function facts(kit: Kit, s: Sheet, y: number, rows: [string, string][]): number {
  for (const [label, value] of rows) {
    s.text(label, M, y, { font: kit.font, size: 9.5, color: MUTED });
    const lines = wrap(kit.bold, value, 10, R - M - 116, 3);
    lines.forEach((l, i) => s.text(l, M + 116, y + i * 13, { font: kit.bold, size: 10 }));
    y += 13 * Math.max(1, lines.length) + 6;
  }
  return y;
}

function items(kit: Kit, s: Sheet, y: number, lines: Line[]): number {
  for (const l of lines) {
    const label = wrap(kit.font, l.label, 9.5, R - M - 110, 2);
    label.forEach((t, i) => s.text(t, M, y + i * 12, { font: kit.font, size: 9.5 }));
    s.text(l.amount < 0 ? `-${rupiah(-l.amount)}` : rupiah(l.amount), R, y, { font: kit.font, size: 9.5, align: "right" });
    y += 12 * label.length + 4;
  }
  return y;
}

function total(kit: Kit, s: Sheet, y: number, label: string, amount: number): number {
  const spoken = wrap(kit.font, terbilang(amount), 9, R - M - 28, 2);
  const h = 44 + spoken.length * 12;
  s.box(M, y, R - M, h, MINT);
  s.box(M, y, 4, h, TEAL);
  s.text(label, M + 16, y + 26, { font: kit.bold, size: 10, color: TEAL });
  s.text(rupiah(amount), R - 12, y + 28, { font: kit.bold, size: 19, color: TEAL, align: "right" });
  spoken.forEach((l, i) => s.text(l, M + 16, y + 46 + i * 12, { font: kit.font, size: 9, color: MUTED }));
  return y + h;
}

async function sign(kit: Kit, s: Sheet, from: Issuer, date: string) {
  const x = R - 150, top = s.h - 168;
  s.text(formatDate(date), x + 75, top, { font: kit.font, size: 9, color: MUTED, align: "center" });
  const img = await embed(kit.doc, from.signature, 600);
  if (img) s.image(img, x + 10, top + 8, 130, 54, true);
  s.rule(x, top + 68, 150, LINE);
  s.text(wrap(kit.bold, from.signer, 9.5, 150, 1)[0] ?? "", x + 75, top + 81, { font: kit.bold, size: 9.5, align: "center" });
  s.text(`Pemilik ${wrap(kit.font, from.kos, 8.5, 108, 1)[0] ?? ""}`, x + 75, top + 93, { font: kit.font, size: 8.5, color: MUTED, align: "center" });
}

function foot(kit: Kit, s: Sheet) {
  s.madeWith(kit.font, M, s.h - 24);
}

function stamp(kit: Kit, s: Sheet, text: string, color: typeof INK, up = 142) {
  const w = kit.bold.widthOfTextAtSize(text, 12) + 28;
  s.box(M, s.h - up, w, 30, color);
  s.text(text, M + w / 2, s.h - up + 19.5, { font: kit.bold, size: 12, color: WHITE, align: "center" });
}

export async function receiptPdf(inv: InvoiceRow, p: Receipt, from: Issuer): Promise<Uint8Array> {
  const kit = await newPdf(`Kwitansi ${receiptNumber(p)}`, from.kos);
  const parts = billLines(invoiceTitle(inv), inv);
  const { s, y: top } = await head(kit, from, "KWITANSI", receiptNumber(p), (parts.length - 5) * 16);
  const payer = p.payer_name?.trim();
  let y = facts(kit, s, top, [
    ["Diterima dari", payer || inv.tenant_name],
    ...(payer && payer.toLowerCase() !== inv.tenant_name.toLowerCase() ? [["Penghuni", inv.tenant_name] as [string, string]] : []),
    ["Kamar", inv.room_code],
    ["Tanggal bayar", formatDate(p.paid_on)],
    ["Cara bayar", methodName(p.method, p.method_label, (id) => id)],
  ]);
  s.rule(M, y - 6, R - M);
  y = items(kit, s, y + 11, parts);
  // What was still owed right after this payment, so an old receipt for a
  // part payment keeps telling the same story.
  const left = Math.max(0, inv.amount - p.paidSoFar);
  const before = p.paidSoFar - p.amount;
  if (before > 0) y = items(kit, s, y, [{ label: "Sudah dibayar sebelumnya", amount: -before }]);
  total(kit, s, y + 4, "Diterima", p.amount);
  if (left === 0) stamp(kit, s, "LUNAS", TEAL);
  else stamp(kit, s, `SISA ${rupiah(left)}`, GOLD);
  await sign(kit, s, from, p.paid_on);
  foot(kit, s);
  return kit.doc.save();
}

// Someone who rented an empty room by the day: always paid in full.
export async function dayReceiptPdf(d: DayPaid, from: Issuer): Promise<Uint8Array> {
  const kit = await newPdf(`Kwitansi ${receiptNumber(d)}`, from.kos);
  const { s, y: top } = await head(kit, from, "KWITANSI", receiptNumber(d), 0);
  let y = facts(kit, s, top, [["Diterima dari", d.guest_name], ...dayFacts(d), ["Tanggal bayar", formatDate(d.paid_on)], ["Cara bayar", methodName(d.method, null, (id) => id)]]);
  s.rule(M, y - 6, R - M);
  y = items(kit, s, y + 11, [{ label: dayLine(d), amount: d.amount }]);
  total(kit, s, y + 4, "Diterima", d.amount);
  stamp(kit, s, "LUNAS", TEAL);
  await sign(kit, s, from, d.paid_on);
  foot(kit, s);
  return kit.doc.save();
}

export async function billPdf(inv: InvoiceRow, from: Issuer, today: string): Promise<Uint8Array> {
  const kit = await newPdf(`Tagihan ${billNumber(inv)}`, from.kos);
  const parts = [...billLines(invoiceTitle(inv), inv), ...(inv.paid_amount > 0 ? [{ label: "Sudah dibayar", amount: -inv.paid_amount }] : [])];
  const { s, y: top } = await head(kit, from, "TAGIHAN", billNumber(inv), (parts.length - 4) * 16 + (from.payTo.length - 2) * 28, 500);
  let y = facts(kit, s, top, [
    ["Kepada", inv.tenant_name],
    ["Kamar", inv.room_code],
    ["Jatuh tempo", formatDate(inv.due_date) + (inv.needs_alert ? ` (telat ${inv.days_late} hari)` : "")],
  ]);
  s.rule(M, y - 6, R - M);
  y = items(kit, s, y + 11, parts);
  y = total(kit, s, y + 4, "Yang harus dibayar", inv.remaining);
  if (from.payTo.length) {
    y += 22;
    s.text("Bayar lewat", M, y, { font: kit.bold, size: 9.5 });
    for (const to of from.payTo) for (const l of wrap(kit.font, to, 9.5, R - M, 2)) s.text(l, M, (y += 14), { font: kit.font, size: 9.5 });
  }
  // Only after the grace days in Pengaturan (3 unless the owner changed them),
  // so a tenant who is a day behind doesn't get a red stamp.
  // Until then it simply says the bill is open.
  if (inv.needs_alert) stamp(kit, s, "TERLAMBAT", RED, 82);
  else if (inv.remaining > 0) stamp(kit, s, inv.paid_amount > 0 ? "BELUM LUNAS" : "BELUM DIBAYAR", GOLD, 82);
  // Only a request to pay, so no signature: that belongs on the receipt.
  s.text(`Dibuat ${formatDate(today)}`, R, s.h - 24, { font: kit.font, size: 7.5, color: MUTED, align: "right" });
  foot(kit, s);
  return kit.doc.save();
}
