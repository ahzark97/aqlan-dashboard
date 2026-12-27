import { defaultTerm, rentTerms } from "@/lib/house";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyRooms } from "@/lib/empty-rooms";
import { depositMoves, depositsHeld, ledger, monthTotals, occupancyByMonth, roomIncome, roomStays } from "@/lib/finance";
import { INVOICE_COLUMNS, invoiceTitle, toInvoice, todayJakarta } from "@/lib/invoices";
import { methodName } from "@/lib/pay-methods";

// The owner's financial reports as plain tables, in Indonesian. xlsx.ts and
// pdf.ts only decide how a table looks, so both files always say the same.

export const KINDS = ["rincian", "ringkasan", "kamar", "deposit", "tunggakan"] as const;
export type Kind = (typeof KINDS)[number];

// width: characters, for both files. pdf false: only in the spreadsheet.
export type Col = { head: string; kind: "text" | "money" | "date" | "count"; width: number; pdf?: false };
export type Cell = string | number | null;
export type Section = { name: string; title: string; cols: Col[]; rows: Cell[][]; total?: Cell[]; empty: string };
export type Report = { title: string; kos: string; period: string; made: string; figures: [string, number][]; sections: Section[]; note: string; file: string; wide: boolean };

const MONTH = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
export const monthName = (ym: string) => MONTH.format(new Date(ym.slice(0, 7) + "-01T00:00:00Z"));
const lastDay = (ym: string) => {
  const d = new Date(ym + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
};
const text = (head: string, width: number, pdf?: false): Col => ({ head, kind: "text", width, pdf });
const money = (head: string, pdf?: false): Col => ({ head, kind: "money", width: 16, pdf });
const date = (head: string): Col => ({ head, kind: "date", width: 14 });
const add = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((s, r) => s + f(r), 0);

export async function buildReport(supabase: SupabaseClient, kind: Kind, year: number, month: string | null): Promise<Report> {
  const today = todayJakarta();
  const from = month ? `${month}-01` : `${year}-01-01`;
  const to = month ? lastDay(month) : `${year}-12-31`;
  const { data: settings } = await supabase.from("property_settings").select("property_name").maybeSingle();
  const kos = settings?.property_name?.trim() || "Kos";
  const slug = kos.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kos";
  const base = {
    kos,
    made: today,
    period: kind === "tunggakan" ? "" : month ? monthName(month) : `Tahun ${year}`,
    file: `kozin-${slug}-${kind}-${kind === "tunggakan" ? today : (month ?? year)}`,
    wide: false,
  };

  if (kind === "ringkasan") {
    const totals = await monthTotals(supabase, `${year}-01-01`, `${year}-12-01`);
    const last = year === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) : 12;
    const months = Array.from({ length: last }, (_, i) => {
      const key = `${year}-${String(i + 1).padStart(2, "0")}-01`;
      const m = totals.find((x) => x.month === key) ?? { income: 0, depositKept: 0, bills: 0, repairs: 0, net: 0 };
      return [monthName(key), m.income, m.depositKept, m.income + m.depositKept, m.bills, m.repairs, m.bills + m.repairs, m.net] as [string, ...number[]];
    });
    const sum = (i: number) => add(months, (m) => m[i] as number);
    return {
      ...base,
      title: "Ringkasan keuangan per bulan",
      wide: true,
      figures: [["Total masuk", sum(3)], ["Total keluar", sum(6)], ["Bersih", sum(7)]],
      sections: [{
        name: "Ringkasan",
        title: "Per bulan",
        cols: [text("Bulan", 18), money("Sewa dan biaya lain"), money("Potongan deposit"), money("Total masuk"), money("Biaya operasional dan komisi"), money("Perbaikan dan barang"), money("Total keluar"), money("Bersih")],
        rows: months,
        total: ["Total", ...[1, 2, 3, 4, 5, 6, 7].map(sum)],
        empty: "",
      }],
      note: "Uang dihitung pada tanggal transfer. Deposit yang diterima tidak dihitung sebagai pemasukan; hanya bagian yang dipotong saat penghuni keluar.",
    };
  }

  if (kind === "kamar") {
    const until = today < to ? today : to;
    const keys = Array.from({ length: Number(until.slice(5, 7)) }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}-01`);
    const [income, rooms, lived] = await Promise.all([roomIncome(supabase, from, until), roomStays(supabase, await rentTerms(), await defaultTerm()), occupancyByMonth(supabase, keys)]);
    const empty = emptyRooms(rooms, from, until);
    const lost = add(empty, (r) => r.lost), earned = [...income.values()].reduce((s, n) => s + n, 0);
    const off = rooms.filter((r) => r.offList).length;
    const rows = rooms.map((r) => {
      const e = empty.find((x) => x.code === r.code);
      return [r.code, income.get(r.code) ?? 0, e?.since ?? null, e?.days ?? null, e?.price ?? null, e?.lost ?? null, r.offList ? "Tidak disewakan" : e?.now ? "Kosong" : "Terisi"] as Cell[];
    });
    return {
      ...base,
      title: "Laporan kamar",
      figures: [["Pemasukan kamar", earned], ["Perkiraan sewa terlewat", lost]],
      sections: [
        {
          name: "Per kamar",
          title: "Per kamar",
          cols: [text("Kamar", 9), money("Pemasukan"), date("Dihitung sejak"), { head: "Hari kosong", kind: "count", width: 9 }, money("Harga sebulan"), money("Perkiraan terlewat"), text("Sekarang", 15)],
          rows,
          total: ["Total", earned, null, add(empty, (r) => r.days), null, lost, null],
          empty: "Belum ada kamar.",
        },
        {
          name: "Terisi per bulan",
          title: "Kamar terisi per bulan",
          cols: [text("Bulan", 18), { head: "Kamar terisi", kind: "count", width: 14 }],
          rows: lived.slice(Math.max(0, lived.findIndex((m) => m.occupied))).map((m) => [monthName(m.month), m.occupied]),
          empty: "Belum ada data.",
        },
      ],
      note: `Perkiraan terlewat = harga sebulan ÷ 30 × hari kosong. Harga sebulan: sewa penghuni sekarang, atau harga kamar kalau kosong. Hari sebelum kamar dicatat di Kozin tidak dihitung.${off ? " Kamar yang sekarang tidak disewakan juga tidak dihitung." : ""}`,
    };
  }

  if (kind === "deposit") {
    const [moves, held, { data: owed }] = await Promise.all([
      depositMoves(supabase, from, to),
      depositsHeld(supabase),
      supabase.from("invoice_overview").select(INVOICE_COLUMNS).eq("kind", "deposit").in("status", ["unpaid", "partial"]).order("due_date"),
    ]);
    const waiting = (owed ?? []).map(toInvoice);
    const TYPE = { received: "Diterima", returned: "Dikembalikan", kept: "Dipotong (jadi pemasukan)" } as const;
    const sum = (t: keyof typeof TYPE) => add(moves.filter((m) => m.type === t), (m) => m.amount);
    const heldTotal = add(held, (d) => d.amount);
    return {
      ...base,
      title: "Laporan deposit",
      figures: [["Diterima", sum("received")], ["Dikembalikan", sum("returned")], ["Dipotong", sum("kept")], ["Dipegang sekarang", heldTotal]],
      sections: [
        {
          name: "Pergerakan",
          title: `Pergerakan deposit, ${base.period.toLowerCase()}`,
          cols: [date("Tanggal"), text("Kamar", 8), text("Penghuni", 24), text("Jenis", 26), money("Jumlah"), text("Catatan", 26)],
          rows: moves.map((m) => [m.date, m.room, m.tenant, TYPE[m.type], m.amount, m.note]),
          empty: "Belum ada deposit yang diterima, dikembalikan, atau dipotong.",
        },
        {
          name: "Dipegang",
          title: "Deposit yang dipegang sekarang",
          cols: [text("Kamar", 8), text("Penghuni", 30), date("Sejak"), money("Jumlah")],
          rows: held.map((d) => [d.room, d.name, d.since, d.amount]),
          total: ["Total", null, null, heldTotal],
          empty: "Belum ada deposit yang dipegang.",
        },
        {
          name: "Belum dibayar",
          title: "Disepakati tapi belum dibayar",
          cols: [text("Kamar", 8), text("Penghuni", 24), date("Jatuh tempo"), money("Jumlah"), money("Sudah dibayar"), money("Sisa")],
          rows: waiting.map((r) => [r.room_code, r.tenant_name, r.due_date, r.amount, r.paid_amount, r.remaining]),
          total: ["Total", null, null, null, null, add(waiting, (r) => r.remaining)],
          empty: "Tidak ada.",
        },
      ],
      note: "Deposit adalah uang titipan penghuni, bukan pendapatan. Dikembalikan saat keluar, dikurangi kerusakan.",
    };
  }

  if (kind === "tunggakan") {
    const { data } = await supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("status", ["unpaid", "partial"]).order("due_date");
    const late = (data ?? []).map(toInvoice).filter((r) => r.status_label === "Terlambat");
    const left = add(late, (r) => r.remaining);
    return {
      ...base,
      title: "Tunggakan saat ini",
      wide: true,
      figures: [["Total tunggakan", left]],
      sections: [{
        name: "Tunggakan",
        title: "Tagihan yang sudah lewat jatuh tempo",
        cols: [text("Kamar", 8), text("Penghuni", 24), text("Tagihan", 34), date("Jatuh tempo"), { head: "Hari telat", kind: "count", width: 11 }, money("Total tagihan"), money("Sudah dibayar"), money("Sisa")],
        rows: late.map((r) => [r.room_code, r.tenant_name, invoiceTitle(r), r.due_date, r.days_late, r.amount, r.paid_amount, r.remaining]),
        total: ["Total", null, null, null, null, add(late, (r) => r.amount), add(late, (r) => r.paid_amount), left],
        empty: "Tidak ada tagihan yang terlambat.",
      }],
      note: "",
    };
  }

  const all = await ledger(supabase, from, to);
  const totalIn = add(all.filter((l) => l.side === "in"), (l) => l.amount);
  const totalOut = add(all.filter((l) => l.side === "out"), (l) => l.amount);
  const byCategory = new Map<string, { side: string; category: string; amount: number }>();
  for (const l of all) {
    const key = l.side + l.category;
    const c = byCategory.get(key) ?? { side: l.side === "in" ? "Masuk" : "Keluar", category: l.category, amount: 0 };
    c.amount += l.amount;
    byCategory.set(key, c);
  }
  const groups = [...byCategory.values()].sort((a, b) => b.side.localeCompare(a.side) || b.amount - a.amount);
  let balance = 0;
  return {
    ...base,
    title: "Laporan keuangan",
    wide: true,
    figures: [["Uang masuk", totalIn], ["Uang keluar", totalOut], ["Bersih", totalIn - totalOut]],
    sections: [
      {
        name: "Per kategori",
        title: "Per kategori",
        cols: [text("Arah", 10), text("Kategori", 34), money("Jumlah")],
        rows: groups.map((g) => [g.side, g.category, g.amount]),
        empty: "Belum ada uang masuk atau keluar.",
      },
      {
        name: "Rincian",
        title: "Setiap uang masuk dan keluar",
        cols: [date("Tanggal"), text("Bulan", 16, false), text("Arah", 9, false), text("Kategori", 20), text("Kamar", 12), text("Penghuni", 22), text("Keterangan", 36), text("Cara bayar", 13), money("Masuk"), money("Keluar"), money("Saldo berjalan")],
        rows: all.map((l) => {
          balance += l.side === "in" ? l.amount : -l.amount;
          // The ledger's description starts with the tenant's name; it has
          // its own column here.
          const desc = l.tenant && l.description.startsWith(l.tenant + ", ") ? l.description.slice(l.tenant.length + 2) : l.description;
          return [l.date, monthName(l.date), l.side === "in" ? "Masuk" : "Keluar", l.category, l.room, l.tenant ?? null, desc, l.method ? methodName(l.method, null, (id) => id) : null, l.side === "in" ? l.amount : null, l.side === "out" ? l.amount : null, balance];
        }),
        total: ["Total", null, null, null, null, null, null, null, totalIn, totalOut, totalIn - totalOut],
        empty: "Belum ada uang masuk atau keluar.",
      },
    ],
    note: "Uang dihitung pada tanggal transfer. Deposit tidak termasuk (lihat laporan Deposit); hanya bagian deposit yang dipotong dihitung sebagai pemasukan.",
  };
}
