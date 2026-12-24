import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { planHas } from "@/lib/plan";
import { depositMoves, depositsHeld, ledger, monthTotals } from "@/lib/finance";
import { INVOICE_COLUMNS, invoiceTitle, toInvoice, todayJakarta } from "@/lib/invoices";
import { methodName } from "@/lib/pay-methods";

// Spreadsheet exports for the owner (open in Excel or Google Sheets).
//   ?jenis=rincian    every money line, with a running balance (default)
//   ?jenis=ringkasan  one row per month
//   ?jenis=deposit    deposits received, returned and kept
//   ?jenis=tunggakan  bills that are late right now
// plus ?tahun=YYYY, and for rincian/deposit an optional ?bulan=YYYY-MM.
//
// Format choices, so it opens cleanly in Indonesian Excel:
// - semicolons between columns (Indonesian Excel uses the comma for decimals)
// - a UTF-8 byte-order mark, so names with accents show correctly
// - amounts as plain whole rupiah (no dots), so they add up as numbers
// - dates as YYYY-MM-DD, which every spreadsheet reads as a date

type Kind = "rincian" | "ringkasan" | "deposit" | "tunggakan";

const MONTH = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const monthName = (ym: string) => MONTH.format(new Date(ym.slice(0, 7) + "-01T00:00:00Z"));
const lastDay = (ym: string) => {
  const d = new Date(ym + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
};

// Text cell: neutralise spreadsheet formulas (=, +, -, @ at the start) and
// quote anything holding a separator, quote or line break.
function cell(v: string | null | undefined): string {
  const text = (v ?? "").replace(/\r?\n/g, " ").trim();
  const safe = /^[=+\-@\t]/.test(text) ? `'${text}` : text;
  return /[;"]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
const num = (n: number | null | undefined) => (n == null ? "" : String(Math.round(n)));
const row = (cells: string[]) => cells.join(";");

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user.profile) return new NextResponse("Tidak diizinkan", { status: 401 });
  if (user.profile.role !== "owner") return new NextResponse("Tidak ada akses", { status: 403 });
  if (!planHas(user.plan, "basic")) return NextResponse.redirect(new URL("/langganan", req.nextUrl));
  const supabase = await createClient();

  const params = req.nextUrl.searchParams;
  const today = todayJakarta();
  const thisYear = Number(today.slice(0, 4));
  const rawYear = params.get("tahun") ?? "";
  const year = /^\d{4}$/.test(rawYear) && Number(rawYear) <= thisYear && Number(rawYear) >= 2000 ? Number(rawYear) : thisYear;
  const rawMonth = params.get("bulan") ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth) && rawMonth.startsWith(String(year)) ? rawMonth : null;
  const rawKind = params.get("jenis");
  const kind: Kind = rawKind === "ringkasan" || rawKind === "deposit" || rawKind === "tunggakan" ? rawKind : "rincian";

  const from = month ? `${month}-01` : `${year}-01-01`;
  const to = month ? lastDay(month) : `${year}-12-31`;
  const period = month ? monthName(month) : `tahun ${year}`;

  const { data: settings } = await supabase.from("property_settings").select("property_name").maybeSingle();
  const kos = settings?.property_name?.trim() || "Kos";

  // Every file starts with what it is, for whom, and when it was made.
  const title = (what: string) => [row([cell(`${what}: ${kos}, ${period}`)]), row([cell(`Dibuat ${today} dari Kozin. Nominal dalam rupiah.`)]), ""];

  let lines: string[];
  let label: string;

  if (kind === "ringkasan") {
    label = "ringkasan";
    const totals = await monthTotals(supabase, `${year}-01-01`, `${year}-12-01`);
    const last = year === thisYear ? Number(today.slice(5, 7)) : 12;
    const months = Array.from({ length: last }, (_, i) => {
      const key = `${year}-${String(i + 1).padStart(2, "0")}-01`;
      return totals.find((m) => m.month === key) ?? { month: key, income: 0, depositKept: 0, bills: 0, repairs: 0, net: 0 };
    });
    const sum = (f: (m: (typeof months)[number]) => number) => months.reduce((s, m) => s + f(m), 0);
    lines = [
      ...title("Ringkasan keuangan per bulan"),
      row(["Bulan", "Sewa dan biaya lain", "Potongan deposit", "Total masuk", "Biaya gedung dan komisi", "Perbaikan dan barang", "Total keluar", "Bersih"]),
      ...months.map((m) =>
        row([
          cell(monthName(m.month)),
          num(m.income),
          num(m.depositKept),
          num(m.income + m.depositKept),
          num(m.bills),
          num(m.repairs),
          num(m.bills + m.repairs),
          num(m.net),
        ]),
      ),
      row([
        "Total",
        num(sum((m) => m.income)),
        num(sum((m) => m.depositKept)),
        num(sum((m) => m.income + m.depositKept)),
        num(sum((m) => m.bills)),
        num(sum((m) => m.repairs)),
        num(sum((m) => m.bills + m.repairs)),
        num(sum((m) => m.net)),
      ]),
      "",
      row([cell("Uang dihitung pada tanggal transfer. Deposit yang diterima tidak dihitung sebagai pemasukan; hanya bagian yang dipotong saat penghuni keluar.")]),
    ];
  } else if (kind === "deposit") {
    label = "deposit";
    const [moves, held, { data: owed }] = await Promise.all([
      depositMoves(supabase, from, to),
      depositsHeld(supabase),
      supabase.from("invoice_overview").select(INVOICE_COLUMNS).eq("kind", "deposit").in("status", ["unpaid", "partial"]).order("due_date"),
    ]);
    const waiting = (owed ?? []).map(toInvoice);
    const TYPE = { received: "Diterima", returned: "Dikembalikan", kept: "Dipotong (jadi pemasukan)" } as const;
    const sum = (t: keyof typeof TYPE) => moves.filter((m) => m.type === t).reduce((s, m) => s + m.amount, 0);
    lines = [
      ...title("Pergerakan deposit"),
      row(["Tanggal", "Kamar", "Penghuni", "Jenis", "Jumlah", "Catatan"]),
      ...(moves.length
        ? moves.map((m) => row([m.date, cell(m.room), cell(m.tenant), cell(TYPE[m.type]), num(m.amount), cell(m.note)]))
        : [row([cell(`Belum ada deposit yang diterima, dikembalikan, atau dipotong pada ${period}.`)])]),
      "",
      row(["", "", "", "Total diterima", num(sum("received")), ""]),
      row(["", "", "", "Total dikembalikan", num(sum("returned")), ""]),
      row(["", "", "", "Total dipotong", num(sum("kept")), ""]),
      "",
      row([cell(`Deposit yang dipegang per ${today}`)]),
      row(["Kamar", "Penghuni", "Sejak", "Jumlah"]),
      ...(held.length
        ? held.map((d) => row([cell(d.room), cell(d.name), d.since, num(d.amount)]))
        : [row([cell("Belum ada deposit yang dipegang.")])]),
      row(["", "", "Total", num(held.reduce((s, d) => s + d.amount, 0))]),
      "",
      row([cell(`Deposit yang disepakati tapi belum dibayar per ${today}`)]),
      row(["Kamar", "Penghuni", "Jatuh tempo", "Jumlah", "Sudah dibayar", "Sisa"]),
      ...(waiting.length
        ? waiting.map((r) => row([cell(r.room_code), cell(r.tenant_name), r.due_date, num(r.amount), num(r.paid_amount), num(r.remaining)]))
        : [row([cell("Tidak ada.")])]),
      row(["", "", "", "", "Total", num(waiting.reduce((s, r) => s + r.remaining, 0))]),
      "",
      row([cell("Deposit adalah uang titipan penghuni, bukan pendapatan. Dikembalikan saat keluar, dikurangi kerusakan.")]),
    ];
  } else if (kind === "tunggakan") {
    label = "tunggakan";
    const { data } = await supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("status", ["unpaid", "partial"]).order("due_date");
    const late = (data ?? []).map(toInvoice).filter((r) => r.status_label === "Terlambat");
    lines = [
      row([cell(`Tunggakan ${kos} per ${today}`)]),
      row([cell("Dibuat dari Kozin. Nominal dalam rupiah.")]),
      "",
      row(["Kamar", "Penghuni", "Tagihan", "Jatuh tempo", "Hari terlambat", "Total tagihan", "Sudah dibayar", "Sisa"]),
      ...(late.length
        ? late.map((r) =>
            row([cell(r.room_code), cell(r.tenant_name), cell(invoiceTitle(r)), r.due_date ?? "", num(r.days_late), num(r.amount), num(r.paid_amount), num(r.remaining)]),
          )
        : [row([cell(`Tidak ada tagihan yang terlambat per ${today}.`)])]),
      row(["", "", "", "", "", "", "Total", num(late.reduce((s, r) => s + r.remaining, 0))]),
    ];
  } else {
    label = "rincian";
    const all = await ledger(supabase, from, to);
    let balance = 0;
    const totalIn = all.filter((l) => l.side === "in").reduce((s, l) => s + l.amount, 0);
    const totalOut = all.filter((l) => l.side === "out").reduce((s, l) => s + l.amount, 0);
    lines = [
      ...title("Rincian uang masuk dan keluar"),
      row(["Tanggal", "Bulan", "Arah", "Kategori", "Kamar/Lokasi", "Penghuni", "Keterangan", "Cara bayar", "Masuk", "Keluar", "Saldo berjalan"]),
      ...all.map((l) => {
        balance += l.side === "in" ? l.amount : -l.amount;
        // The ledger's description starts with the tenant's name; it has
        // its own column here.
        const desc = l.tenant && l.description.startsWith(l.tenant + ", ") ? l.description.slice(l.tenant.length + 2) : l.description;
        return row([
          l.date,
          cell(monthName(l.date)),
          l.side === "in" ? "Masuk" : "Keluar",
          cell(l.category),
          cell(l.room),
          cell(l.tenant),
          cell(desc),
          l.method ? methodName(l.method, null, (id) => id) : "",
          l.side === "in" ? num(l.amount) : "",
          l.side === "out" ? num(l.amount) : "",
          num(balance),
        ]);
      }),
      "",
      row(["", "", "", "", "", "", "Total", "", num(totalIn), num(totalOut), ""]),
      row(["", "", "", "", "", "", "Bersih", "", num(totalIn - totalOut), "", ""]),
      "",
      row([cell("Uang dihitung pada tanggal transfer. Deposit tidak termasuk (lihat unduhan Deposit); hanya bagian deposit yang dipotong dihitung sebagai pemasukan.")]),
    ];
  }

  const slug = kos.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kos";
  const when = kind === "tunggakan" ? today : month ?? String(year);
  const filename = `kozin-${slug}-${label}-${when}.csv`;

  return new NextResponse("\uFEFF" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
