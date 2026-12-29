import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { planHas } from "@/lib/plan";
import { buildBackup } from "@/lib/reports/backup";
import { createClient } from "@/lib/supabase/server";

// What goes into the owner's backup: the Excel file, and where the photos are.
// The links work for an hour. ?ktp=1 adds the tenants' ID photos.
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (user.profile?.role !== "owner") return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });
  // Whoever is leaving gets a copy, on any plan.
  if (!planHas(user.plan, "pro") && !user.plan?.closing_on) return NextResponse.json({ error: "Paket Pro" }, { status: 402 });
  try {
    const body = await buildBackup(await createClient(), req.nextUrl.searchParams.get("ktp") === "1");
    return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("backup", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Gagal" }, { status: 500 });
  }
}
