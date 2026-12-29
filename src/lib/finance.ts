import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { invoiceTitle, type InvoiceRow } from "@/lib/invoices";
import { roomPrice, type RoomStays } from "@/lib/empty-rooms";
import { dayIncome } from "@/lib/day-rent";
import { shortDate } from "@/lib/format";
import { isHouse } from "@/lib/house";
import { costText, named, type Lang } from "@/lib/i18n-shared";
import type { PayMethod } from "@/lib/pay-methods";

// Cash basis: money counts on the day it came in or went out.
// Deposits received are not income (they're owed back); only the part kept
// at move-out is. Matches the monthly_finance view in the database.

export type LedgerLine = {
  date: string;
  side: "in" | "out";
  category: string;
  description: string;
  room: string | null;
  amount: number;
  // What kind of money, for colours: rent, guest_fee, other, deposit_kept,
  // a bill category (listrik_gedung, …), perbaikan, penggantian, pembelian.
  kind: string;
  // For the report files: who paid, and how.
  tenant?: string;
  method?: PayMethod;
};

export type MonthTotals = {
  month: string; // YYYY-MM-01
  income: number;
  depositKept: number;
  bills: number;
  repairs: number;
  net: number;
};

// One meaning per color across every money chart: teal is money in,
// orange is money out. Theme variables, so dark mode gets its own steps.
export const CHART = { income: "var(--color-chart-1)", expense: "var(--color-chart-2)" };

// Sequential shades of one hue for "how much" charts: share 0..1 runs from a
// pale step (35% of the hue over the surface) to the full hue.
export function shade(hue: string, share: number) {
  const pct = Math.round(35 + 65 * Math.max(0, Math.min(1, share)));
  return `color-mix(in oklab, ${hue} ${pct}%, var(--color-stone-100))`;
}
// Rooms filled use their own hue (blue), so they never read as money.
export const OCCUPANCY = "var(--color-chart-3)";

// The seeded names of the built-in categories (0048), to spot a rename.
const DEFAULT_CAT: Record<string, string> = {
  listrik_gedung: "Listrik gedung",
  air_pam: "Air PAM",
  internet: "Internet",
  gaji_penjaga: "Gaji penjaga",
  layanan_online: "Layanan online",
  komisi: "Komisi agen",
  perawatan: "Perawatan gedung",
  lainnya: "Lainnya",
};

const BILL_LABEL: Record<string, string> = {
  listrik_gedung: "Listrik gedung",
  internet: "Internet",
  air_pam: "Air PAM",
  gaji_penjaga: "Gaji penjaga",
  layanan_online: "Layanan online",
  lainnya: "Biaya operasional lainnya",
  komisi: "Komisi agen",
  perawatan: "Perawatan gedung",
};

export async function monthTotals(supabase: SupabaseClient, from: string, to: string): Promise<MonthTotals[]> {
  const { data } = await supabase.from("monthly_finance").select("*").gte("month", from).lte("month", to).order("month");
  return (data ?? []).map((r) => ({
    month: r.month,
    income: Number(r.income_rent_and_fees),
    depositKept: Number(r.income_deposit_kept),
    bills: Number(r.expense_bills),
    repairs: Number(r.expense_repairs),
    net: Number(r.net),
  }));
}

type PaymentRow = {
  amount: number;
  paid_on: string;
  method: PayMethod;
  invoice: Pick<InvoiceRow, "kind" | "period_start" | "period_end" | "description"> & {
    tenancy: { room: { code: string }; tenant: { full_name: string } };
  };
};
type RepairRow = {
  event_date: string;
  event_type: string;
  cost: number;
  notes: string | null;
  item: { location_note: string | null; type: { name: string; name_en: string | null }; room: { code: string } | null };
};

// Every money line between two dates (inclusive), oldest first.
const CATEGORY_EN: Record<string, string> = {
  Sewa: "Rent",
  "Biaya tamu": "Guest fee",
  "Sewa harian": "Rooms by the day",
  "Biaya lain": "Other fee",
  "Biaya bulanan": "Monthly fee",
  Denda: "Late fee",
  "Potongan deposit": "Deposit kept",
  "Listrik gedung": "Building electricity",
  Internet: "Internet",
  "Air PAM": "Water (PAM)",
  "Gaji penjaga": "Caretaker's pay",
  "Biaya operasional lainnya": "Other operating cost",
  "Komisi agen": "Agent commission",
  "Layanan online": "Online services",
  "Biaya operasional": "Operating cost",
  Perbaikan: "Repair",
  "Penggantian barang": "Item replacement",
  "Pembelian barang": "Item purchase",
  "Area bersama": "Shared area",
};

// lang only changes the words on screen; the report files use Indonesian.
export async function ledger(supabase: SupabaseClient, from: string, to: string, lang: Lang = "id"): Promise<LedgerLine[]> {
  const w = (id: string) => (lang === "en" ? CATEGORY_EN[id] ?? id : id);
  const house = await isHouse();
  const [daily, pay, kept, bills, repairs] = await Promise.all([
    dayIncome(supabase, from, to),
    supabase
      .from("payments")
      .select(
        "amount, paid_on, method, invoice:invoices!inner(kind, period_start, period_end, description, tenancy:tenancies!inner(room:rooms!inner(code), tenant:tenants!inner(full_name)))",
      )
      .is("voided_at", null)
      // Rent covered by a kept deposit counts once, as "Potongan deposit".
      .neq("method", "deposit")
      .neq("invoice.kind", "deposit")
      .gte("paid_on", from)
      .lte("paid_on", to),
    supabase
      .from("tenancies")
      .select("deposit_amount, deposit_returned_amount, deposit_returned_on, deposit_deduction_note, room:rooms!inner(code), tenant:tenants!inner(full_name)")
      .not("deposit_returned_on", "is", null)
      .gte("deposit_returned_on", from)
      .lte("deposit_returned_on", to),
    supabase.from("expenses").select("description, category, amount, paid_on, recurring:recurring_bills(name_en), cat:expense_categories(name, builtin)").not("paid_on", "is", null).gte("paid_on", from).lte("paid_on", to),
    supabase
      .from("facility_events")
      .select("event_date, event_type, cost, notes, item:facility_items!inner(location_note, type:facility_types!inner(name, name_en), room:rooms(code))")
      .gt("cost", 0)
      .gte("event_date", from)
      .lte("event_date", to),
  ]);

  const lines: LedgerLine[] = daily.map((d) => ({
    date: d.paid_on, side: "in", category: w("Sewa harian"), kind: "day_rent", room: d.room.code, amount: d.amount, tenant: d.guest_name, method: d.method as PayMethod,
    description: lang === "en" ? `${d.guest_name}, ${d.days} day${d.days === 1 ? "" : "s"} from ${shortDate(d.start_date, lang)}` : `${d.guest_name}, ${d.days} hari mulai ${shortDate(d.start_date, lang)}`,
  }));
  for (const p of (pay.data ?? []) as unknown as PaymentRow[]) {
    if (p.invoice.kind === "deposit") continue;
    lines.push({
      date: p.paid_on,
      side: "in",
      category: w(p.invoice.kind === "rent" ? "Sewa" : p.invoice.kind === "guest_fee" ? "Biaya tamu" : p.invoice.kind === "late_fee" ? "Denda" : p.invoice.kind === "service" ? "Layanan" : p.invoice.kind === "monthly_fee" ? "Biaya bulanan" : "Biaya lain"),
      description: `${p.invoice.tenancy.tenant.full_name}, ${invoiceTitle(p.invoice, lang)}`,
      room: p.invoice.tenancy.room.code,
      amount: Number(p.amount),
      kind: p.invoice.kind === "rent" || p.invoice.kind === "guest_fee" ? p.invoice.kind : "other",
      tenant: p.invoice.tenancy.tenant.full_name,
      method: p.method,
    });
  }
  for (const t of (kept.data ?? []) as unknown as {
    deposit_amount: number;
    deposit_returned_amount: number | null;
    deposit_returned_on: string;
    deposit_deduction_note: string | null;
    room: { code: string };
    tenant: { full_name: string };
  }[]) {
    const amount = Number(t.deposit_amount) - Number(t.deposit_returned_amount ?? 0);
    if (amount <= 0) continue;
    lines.push({
      date: t.deposit_returned_on,
      side: "in",
      category: w("Potongan deposit"),
      description: `${t.tenant.full_name}${t.deposit_deduction_note ? `, ${t.deposit_deduction_note}` : ""}`,
      room: t.room.code,
      amount,
      kind: "deposit_kept",
      tenant: t.tenant.full_name,
    });
  }
  for (const b of bills.data ?? []) {
    lines.push({
      date: b.paid_on!,
      side: "out",
      // The owner's own category name; built-ins keep their usual label
      // until renamed.
      category: (() => {
        const c = b.cat as unknown as { name: string; builtin: string | null } | null;
        if (c && (!c.builtin || c.name !== DEFAULT_CAT[c.builtin])) return c.name;
        return w(BILL_LABEL[b.category] ?? "Biaya operasional");
      })(),
      description: costText(named(b.description, (b.recurring as unknown as { name_en: string | null } | null)?.name_en, lang), b.category, house),
      room: null,
      amount: Number(b.amount ?? 0),
      kind: b.category,
    });
  }
  for (const r of (repairs.data ?? []) as unknown as RepairRow[]) {
    lines.push({
      date: r.event_date,
      side: "out",
      category: w(r.event_type === "perbaikan" ? "Perbaikan" : r.event_type === "penggantian" ? "Penggantian barang" : "Pembelian barang"),
      description: `${named(r.item.type.name, r.item.type.name_en, lang)}${r.notes ? `, ${r.notes}` : ""}`,
      room: r.item.room?.code ?? r.item.location_note ?? w("Area bersama"),
      amount: Number(r.cost),
      kind: r.event_type,
    });
  }
  return lines.sort((a, b) => a.date.localeCompare(b.date) || (a.side === b.side ? 0 : a.side === "in" ? -1 : 1));
}

export type DepositHeld = { room: string; name: string; amount: number; since: string };

// Deposits actually paid by tenants who still live here (owed back at
// move-out). Follows room moves: the deposit bill may sit on an earlier stay.
export async function depositsHeld(supabase: SupabaseClient): Promise<DepositHeld[]> {
  const [{ data: stays }, { data: pays }] = await Promise.all([
    supabase.from("tenancies").select("id, previous_tenancy_id, status, start_date, room:rooms!inner(code), tenant:tenants!inner(full_name)"),
    supabase.from("payments").select("amount, invoice:invoices!inner(kind, tenancy_id)").is("voided_at", null).eq("invoice.kind", "deposit"),
  ]);
  type Stay = { id: string; previous_tenancy_id: string | null; status: string; start_date: string; room: { code: string }; tenant: { full_name: string } };
  const byId = new Map(((stays ?? []) as unknown as Stay[]).map((s) => [s.id, s]));
  const paid = new Map<string, number>();
  for (const p of (pays ?? []) as unknown as { amount: number; invoice: { tenancy_id: string } }[]) {
    paid.set(p.invoice.tenancy_id, (paid.get(p.invoice.tenancy_id) ?? 0) + Number(p.amount));
  }
  const held: DepositHeld[] = [];
  for (const s of byId.values()) {
    if (s.status !== "active" && s.status !== "booked") continue;
    let total = 0;
    let first = s.start_date;
    for (let cur: Stay | undefined = s; cur; cur = cur.previous_tenancy_id ? byId.get(cur.previous_tenancy_id) : undefined) {
      total += paid.get(cur.id) ?? 0;
      first = cur.start_date;
    }
    if (total > 0) held.push({ room: s.room.code, name: s.tenant.full_name, amount: total, since: first });
  }
  return held.sort((a, b) => a.room.localeCompare(b.room));
}


export type DepositMove = {
  date: string;
  room: string;
  tenant: string;
  type: "received" | "returned" | "kept";
  amount: number;
  note: string | null;
};

// Deposit money moving between dates (inclusive): paid in by tenants,
// paid back at move-out, and the part kept. Deposits are tenants' money,
// so this is listed apart from income.
export async function depositMoves(supabase: SupabaseClient, from: string, to: string): Promise<DepositMove[]> {
  const [{ data: pays }, { data: outs }] = await Promise.all([
    supabase
      .from("payments")
      .select("amount, paid_on, invoice:invoices!inner(kind, tenancy:tenancies!inner(room:rooms!inner(code), tenant:tenants!inner(full_name)))")
      .is("voided_at", null)
      .eq("invoice.kind", "deposit")
      .gte("paid_on", from)
      .lte("paid_on", to),
    supabase
      .from("tenancies")
      .select("deposit_amount, deposit_returned_amount, deposit_returned_on, deposit_deduction_note, room:rooms!inner(code), tenant:tenants!inner(full_name)")
      .not("deposit_returned_on", "is", null)
      .gte("deposit_returned_on", from)
      .lte("deposit_returned_on", to),
  ]);
  const moves: DepositMove[] = [];
  for (const p of (pays ?? []) as unknown as { amount: number; paid_on: string; invoice: { tenancy: { room: { code: string }; tenant: { full_name: string } } } }[]) {
    moves.push({ date: p.paid_on, room: p.invoice.tenancy.room.code, tenant: p.invoice.tenancy.tenant.full_name, type: "received", amount: Number(p.amount), note: null });
  }
  for (const t of (outs ?? []) as unknown as {
    deposit_amount: number;
    deposit_returned_amount: number | null;
    deposit_returned_on: string;
    deposit_deduction_note: string | null;
    room: { code: string };
    tenant: { full_name: string };
  }[]) {
    const back = Number(t.deposit_returned_amount ?? 0);
    const kept = Number(t.deposit_amount) - back;
    if (back > 0) moves.push({ date: t.deposit_returned_on, room: t.room.code, tenant: t.tenant.full_name, type: "returned", amount: back, note: null });
    if (kept > 0) moves.push({ date: t.deposit_returned_on, room: t.room.code, tenant: t.tenant.full_name, type: "kept", amount: kept, note: t.deposit_deduction_note });
  }
  return moves.sort((a, b) => a.date.localeCompare(b.date) || a.room.localeCompare(b.room));
}

// Money in per room between dates (inclusive): rent and other fees paid,
// counted on the transfer date. Deposits are tenants' money and amounts
// taken from a deposit were counted when it was paid, so both are left out.
export async function roomIncome(supabase: SupabaseClient, from: string, to: string): Promise<Map<string, number>> {
  const [{ data }, daily] = await Promise.all([
    supabase
      .from("payments")
      .select("amount, invoice:invoices!inner(kind, tenancy:tenancies!inner(room:rooms!inner(code)))")
      .is("voided_at", null)
      .neq("method", "deposit")
      .neq("invoice.kind", "deposit")
      .gte("paid_on", from)
      .lte("paid_on", to),
    dayIncome(supabase, from, to),
  ]);
  const sums = new Map<string, number>();
  for (const d of daily) sums.set(d.room.code, (sums.get(d.room.code) ?? 0) + d.amount);
  for (const p of (data ?? []) as unknown as { amount: number; invoice: { tenancy: { room: { code: string } } } }[]) {
    const code = p.invoice.tenancy.room.code;
    sums.set(code, (sums.get(code) ?? 0) + p.amount);
  }
  return sums;
}

// Every room with its stays and its price, for the empty rooms report.
// terms: months per rent period, for a kontrakan (lib/house.ts).
export async function roomStays(supabase: SupabaseClient, terms?: Map<string, { months: number }>, usual = 1): Promise<RoomStays[]> {
  const [{ data: rooms }, { data: stays }, { data: rates }, { data: kos }] = await Promise.all([
    supabase.from("rooms").select("id, code, created_at, blocked_reason").order("code"),
    supabase.from("tenancies").select("id, room_id, start_date, end_date, status, monthly_rate").in("status", ["active", "ended"]).order("start_date"),
    supabase.from("room_rates").select("room_id, rate_single, rate_putra"),
    supabase.from("property_settings").select("rate_single, rate_putra").maybeSingle(),
  ]);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
  // What the tenant living there pays, else the usual price, both for a month.
  const month = (living: { id: string; monthly_rate: number } | undefined, empty: number | null | undefined) =>
    Math.round(living ? roomPrice(living.monthly_rate, null, null, null) / (terms?.get(living.id)?.months ?? 1) : roomPrice(null, empty, null, null) / usual);
  return (rooms ?? []).map((r) => {
    const rate = rates?.find((x) => x.room_id === r.id);
    const own = (stays ?? []).filter((s) => s.room_id === r.id);
    return {
      code: r.code as string,
      added: day.format(new Date(r.created_at as string)),
      offList: r.blocked_reason !== null,
      price: month(own.findLast((s) => s.status === "active"), rate?.rate_single ?? rate?.rate_putra ?? kos?.rate_single ?? kos?.rate_putra ?? own.at(-1)?.monthly_rate),
      // Someone who still lives there hasn't left, whatever date was planned.
      stays: own.map((s) => ({ from: s.start_date as string, to: s.status === "ended" ? ((s.end_date as string | null) ?? (s.start_date as string)) : null })),
    };
  });
}

// Rooms lived in during each month: a room counts once if any stay (current
// or ended) overlaps the month. Bookings not yet checked in don't count.
export async function occupancyByMonth(supabase: SupabaseClient, months: string[]): Promise<{ month: string; occupied: number }[]> {
  if (months.length === 0) return [];
  const last = months[months.length - 1];
  const end = new Date(last + "T00:00:00Z");
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const { data } = await supabase
    .from("tenancies")
    .select("room_id, start_date, end_date")
    .in("status", ["active", "ended"])
    .lte("start_date", end.toISOString().slice(0, 10));
  const stays = (data ?? []) as { room_id: string; start_date: string; end_date: string | null }[];
  return months.map((m) => {
    const e = new Date(m + "T00:00:00Z");
    e.setUTCMonth(e.getUTCMonth() + 1, 0);
    const monthEnd = e.toISOString().slice(0, 10);
    const rooms = new Set(stays.filter((s) => s.start_date <= monthEnd && (!s.end_date || s.end_date >= m)).map((s) => s.room_id));
    return { month: m, occupied: rooms.size };
  });
}
