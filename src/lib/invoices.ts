import { houseWords, word, type Lang } from "./i18n-shared";
import { formatDate, rupiah } from "@/lib/format";
import { TEMPLATES, bodyOf, fillTemplate, type Templates } from "@/lib/templates";

// One row of public.invoice_overview.
export type InvoiceRow = {
  id: string;
  kind: "rent" | "deposit" | "guest_fee" | "other" | "late_fee" | "service" | "monthly_fee";
  period_index: number | null;
  period_start: string | null;
  period_end: string | null;
  description: string | null;
  amount: number;
  due_date: string;
  status: "unpaid" | "partial" | "paid" | "void";
  status_label: "Lunas" | "Batal" | "Terlambat" | "Kurang bayar" | "Belum bayar";
  paid_amount: number;
  remaining: number;
  days_late: number;
  needs_alert: boolean;
  tenancy_id: string;
  room_code: string;
  tenant_name: string;
  whatsapp: string;
  // Rent discount on this bill (migration 0028); 0 / null when none.
  base_amount: number | null;
  discount_amount: number;
  discount_label: string | null;
  // Monthly fees on a rent bill (0054): their total, and "Air Rp50.000, …".
  fees_amount: number;
  fees_label: string | null;
};

export const INVOICE_COLUMNS =
  "id, kind, period_index, period_start, period_end, description, amount, due_date, status, status_label, paid_amount, remaining, days_late, needs_alert, tenancy_id, room_code, tenant_name, whatsapp, base_amount, discount_amount, discount_label, fees_amount, fees_label";

// Supabase returns bigint columns as strings; make the money fields numbers.
export function toInvoice(row: Record<string, unknown>): InvoiceRow {
  return {
    ...(row as InvoiceRow),
    amount: Number(row.amount),
    paid_amount: Number(row.paid_amount),
    remaining: Number(row.remaining),
    days_late: Number(row.days_late),
    base_amount: row.base_amount == null ? null : Number(row.base_amount),
    discount_amount: Number(row.discount_amount ?? 0),
    discount_label: (row.discount_label as string | null) ?? null,
    fees_amount: Number(row.fees_amount ?? 0),
    fees_label: (row.fees_label as string | null) ?? null,
  };
}

export const STATUS_CHIP: Record<InvoiceRow["status_label"], string> = {
  Lunas: "bg-emerald-100 text-emerald-800",
  Batal: "bg-stone-200 text-stone-600",
  Terlambat: "bg-red-100 text-red-800",
  "Kurang bayar": "bg-gold-100 text-gold-700",
  "Belum bayar": "bg-stone-100 text-stone-700",
};

const KIND_LABEL: Record<InvoiceRow["kind"], string> = {
  rent: "Sewa",
  deposit: "Deposit",
  guest_fee: "Biaya tamu",
  other: "Lainnya",
  late_fee: "Denda",
  service: "Layanan",
  monthly_fee: "Biaya bulanan",
};

// "Sewa 5 Des 2026 – 4 Jan 2027" / "Deposit" / description for others.
// lang only changes what the screen shows; WhatsApp messages use Indonesian.
export function invoiceTitle(
  inv: Pick<InvoiceRow, "kind" | "period_start" | "period_end" | "description">,
  lang: Lang = "id",
): string {
  const kind = word(KIND_LABEL[inv.kind], lang);
  if (inv.kind === "rent" && inv.period_start && inv.period_end) {
    return `${kind} ${formatDate(inv.period_start, lang)} – ${formatDate(inv.period_end, lang)}`;
  }
  // A monthly fee is named by the owner ("Air", "Parkir motor"): name + month.
  if (inv.kind === "monthly_fee" && inv.period_start) {
    return `${inv.description ?? kind} ${formatDate(inv.period_start, lang)} – ${formatDate(inv.period_end ?? inv.period_start, lang)}`;
  }
  // Late fees carry their own full title ("Denda telat sewa …").
  if (inv.kind === "late_fee" && inv.description) return lang === "en" ? inv.description.replace("Denda telat sewa", "Late fee, rent") : inv.description;
  return inv.description ? `${kind}: ${inv.description}` : kind;
}

// Just the kind, for one-line rows: "Sewa", "Deposit", or the fee's own name.
export function invoiceKind(inv: Pick<InvoiceRow, "kind" | "description">, lang: Lang = "id"): string {
  return (inv.kind === "monthly_fee" && inv.description) || word(KIND_LABEL[inv.kind], lang);
}

// Bank details for transfer messages, plus the kos name shown in them.
// extra: other ways to pay (e-wallet, QRIS, another bank), already written out.
export type Bank = { name: string | null; number: string | null; holder: string | null; kos?: string | null; extra?: string[]; templates?: Templates };

// Where to pay, for a message: "BCA 123 a.n. Rina atau DANA 0812 a.n. Rina".
// Null when nothing is set.
export function payTo(bank: Bank): string | null {
  const main = bank.name && bank.number ? `${bank.name} ${bank.number}${bank.holder ? ` a.n. ${bank.holder}` : ""}` : null;
  const all = [main, ...(bank.extra ?? [])].filter((x): x is string => Boolean(x));
  return all.length ? all.join(" atau ") : null;
}

// The "please pay" sentence. With only a bank account it keeps the old wording.
export function payAsk(bank: Bank): string {
  const to = payTo(bank);
  if (!to) return " Mohon kirim bukti transfernya ya.";
  if (!bank.extra?.length) return ` Mohon transfer ke ${to} dan kirim bukti transfernya ya.`;
  return ` Mohon dibayar lewat ${to}, lalu kirim buktinya ya.`;
}

// Reminder to the tenant (spec §5).
export function reminderText(inv: InvoiceRow, bank: Bank): string {
  const firstName = inv.tenant_name.split(" ")[0];
  const what = inv.kind === "rent" ? `sewa kamar ${inv.room_code} periode ${formatDate(inv.period_start)} – ${formatDate(inv.period_end)}` : `${invoiceTitle(inv).toLowerCase()} kamar ${inv.room_code}`;
  // "(sewa Rp2.000.000, Air Rp50.000)" when the bill has a discount or fees.
  const parts = [
    inv.discount_amount > 0 && inv.base_amount ? `sewa ${rupiah(inv.base_amount)}, ${inv.discount_label ?? "potongan"} -${rupiah(inv.discount_amount)}` : null,
    inv.fees_amount > 0 ? `${inv.discount_amount > 0 ? "" : `sewa ${rupiah(inv.amount - inv.fees_amount)}, `}${inv.fees_label ?? `biaya bulanan ${rupiah(inv.fees_amount)}`}` : null,
  ].filter(Boolean);
  const promo = parts.length ? ` (${parts.join(", ")})` : "";
  return fillTemplate(bodyOf("pengingat", bank.templates), {
    nama: firstName,
    tagihan: bank.templates?.house ? houseWords(what) : what,
    kamar: inv.room_code,
    kos: bank.kos || "kos",
    jumlah: `${rupiah(inv.remaining)}${promo}`,
    jatuh_tempo: formatDate(inv.due_date),
    bayar: payAsk(bank).trim(),
  });
}

// The day after a rent bill's period: when the next one is due.
export function nextDueOf(inv: Pick<InvoiceRow, "kind" | "period_end">): string | null {
  if (inv.kind !== "rent" || !inv.period_end) return null;
  const d = new Date(inv.period_end + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// Confirmation for the family WhatsApp group (spec §5).
export function receiptText(
  inv: InvoiceRow,
  payment: { amount: number; paid_on: string },
  nextDue: string | null,
  body: string = TEMPLATES.kwitansi.body,
  kos = "kos",
): string {
  const detail = [
    inv.discount_amount > 0 && inv.base_amount ? `Sewa ${rupiah(inv.base_amount)} · ${inv.discount_label ?? "Potongan"} -${rupiah(inv.discount_amount)}` : null,
    inv.fees_amount > 0 ? `+ ${inv.fees_label ?? `biaya bulanan ${rupiah(inv.fees_amount)}`}` : null,
  ].filter(Boolean);
  return fillTemplate(body, {
    penghuni: inv.tenant_name,
    nama: inv.tenant_name.split(" ")[0],
    kamar: inv.room_code,
    kos,
    tagihan: [invoiceTitle(inv), ...detail].join("\n"),
    jumlah: rupiah(payment.amount),
    tanggal: formatDate(payment.paid_on),
    status: inv.remaining <= 0
      ? `LUNAS${nextDue ? ` · Jatuh tempo berikutnya: ${formatDate(nextDue)}` : ""}`
      : `KURANG BAYAR · Sisa ${rupiah(inv.remaining)}`,
  });
}

// Monthly recap for the family group: every payment received that month.
export function recapText(
  monthLabel: string,
  rows: { room: string; name: string; title: string; amount: number; paid_on: string }[],
): string {
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const lines = rows.map((r, i) => `${i + 1}. Kamar ${r.room} · ${r.name}\n   ${r.title}\n   ${rupiah(r.amount)}, tgl ${formatDate(r.paid_on)}`);
  return [`📋 Rekap pembayaran ${monthLabel}`, "", ...lines, "", `Total masuk: ${rupiah(total)} (${rows.length} pembayaran)`].join("\n");
}

export function waLink(text: string, phone?: string): string {
  return `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;
}

export function todayJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}
