import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { todayJakarta } from "@/lib/invoices";
import { planHas } from "@/lib/plan";
import { KINDS, buildReport, type Kind } from "@/lib/reports/build";
import { reportPdf } from "@/lib/reports/pdf";
import { reportXlsx } from "@/lib/reports/xlsx";
import { loadFile } from "@/lib/signature";
import { createClient } from "@/lib/supabase/server";

// The owner's reports as a file.
//   ?format=xlsx (default) or pdf
//   ?jenis=rincian    every money line, with a running balance (default)
//   ?jenis=ringkasan  one row per month
//   ?jenis=kamar      income, empty days and lost rent per room
//   ?jenis=deposit    deposits received, returned and kept
//   ?jenis=tunggakan  bills that are late right now
// plus ?tahun=YYYY, and for rincian/deposit an optional ?bulan=YYYY-MM.
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user.profile) return new NextResponse("Tidak diizinkan", { status: 401 });
  if (user.profile.role !== "owner") return new NextResponse("Tidak ada akses", { status: 403 });
  if (!planHas(user.plan, "pro")) return NextResponse.redirect(new URL("/langganan", req.nextUrl));

  const params = req.nextUrl.searchParams;
  const thisYear = Number(todayJakarta().slice(0, 4));
  const rawYear = params.get("tahun") ?? "";
  const year = /^\d{4}$/.test(rawYear) && Number(rawYear) <= thisYear && Number(rawYear) >= 2000 ? Number(rawYear) : thisYear;
  const kind: Kind = KINDS.find((k) => k === params.get("jenis")) ?? "rincian";
  const rawMonth = params.get("bulan") ?? "";
  const month = (kind === "rincian" || kind === "deposit") && /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth) && rawMonth.startsWith(String(year)) ? rawMonth : null;
  const pdf = params.get("format") === "pdf";

  const supabase = await createClient();
  const [report, { data: s }] = await Promise.all([
    buildReport(supabase, kind, year, month),
    pdf ? supabase.from("property_settings").select("logo_path").maybeSingle() : { data: null },
  ]);
  const bytes = pdf ? await reportPdf(report, s?.logo_path ? await loadFile(supabase, "kos-logo", s.logo_path) : null) : await reportXlsx(report);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${report.file}.${pdf ? "pdf" : "xlsx"}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
