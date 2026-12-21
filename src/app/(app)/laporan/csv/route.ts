import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { ledger } from "@/lib/finance";
import { todayJakarta } from "@/lib/invoices";

// One year of money lines as CSV (opens in Excel / Google Sheets).
// Semicolons, because Indonesian Excel uses the comma as decimal mark.
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user.profile) return new NextResponse("Tidak diizinkan", { status: 401 });
  if (user.profile.role !== "owner") return new NextResponse("Tidak ada akses", { status: 403 });

  const thisYear = Number(todayJakarta().slice(0, 4));
  const raw = req.nextUrl.searchParams.get("tahun") ?? "";
  const year = /^\d{4}$/.test(raw) && Number(raw) <= thisYear ? Number(raw) : thisYear;

  const lines = await ledger(supabase, `${year}-01-01`, `${year}-12-31`);
  // Neutralise spreadsheet formulas in text cells (=, +, -, @ at the start).
  const cell = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[;"\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const rows = [
    ["Tanggal", "Jenis", "Kategori", "Kamar/Lokasi", "Keterangan", "Masuk", "Keluar"].join(";"),
    ...lines.map((l) =>
      [
        l.date,
        l.side === "in" ? "Masuk" : "Keluar",
        cell(l.category),
        cell(l.room ?? ""),
        cell(l.description),
        l.side === "in" ? String(l.amount) : "",
        l.side === "out" ? String(l.amount) : "",
      ].join(";"),
    ),
  ];
  const totalIn = lines.filter((l) => l.side === "in").reduce((s, l) => s + l.amount, 0);
  const totalOut = lines.filter((l) => l.side === "out").reduce((s, l) => s + l.amount, 0);
  rows.push(["", "", "", "", "Total", String(totalIn), String(totalOut)].join(";"));
  rows.push(["", "", "", "", "Bersih", String(totalIn - totalOut), ""].join(";"));

  return new NextResponse("\uFEFF" + rows.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-aqlan-${year}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
