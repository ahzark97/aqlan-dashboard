import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { DayPaid } from "@/lib/day-receipt";
import { dayReceiptPdf, receiptNumber } from "@/lib/pdf/bill";
import { loadFile, loadSignature } from "@/lib/signature";
import { createClient } from "@/lib/supabase/server";

// The receipt of a guest who rented by the day. Made fresh each time and never
// stored; for whoever may see the other receipts. The database only gives
// this kos's own guests.
const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(_req: NextRequest, { params }: RouteContext<"/pembayaran/harian/[id]/pdf">) {
  const user = await getCurrentUser();
  if (!user.profile?.manages) return new NextResponse("Tidak ada akses", { status: 403 });
  const { id } = await params;
  if (!UUID.test(id)) return new NextResponse("Tidak ditemukan", { status: 404 });

  const supabase = await createClient();
  const settings = async () => {
    const { data } = await supabase.from("property_settings").select("property_name, logo_path").maybeSingle();
    return { kos: data?.property_name?.trim() || "Kos", logo: data?.logo_path ? await loadFile(supabase, "kos-logo", data.logo_path) : null };
  };
  const [{ data: row }, own, signature] = await Promise.all([
    supabase.from("day_rents").select("id, guest_name, people, start_date, days, rate, amount, paid_on, method, cancelled_on, kept, room:rooms!inner(code)").eq("id", id).maybeSingle(),
    settings(),
    loadSignature(supabase),
  ]);
  // Money that went back has no receipt.
  if (!row || (row.cancelled_on && !row.kept)) return new NextResponse("Tidak ditemukan", { status: 404 });
  const d: DayPaid = { ...row, rate: Number(row.rate), amount: Number(row.amount), room: (row.room as unknown as { code: string }).code };
  const bytes = await dayReceiptPdf(d, { ...own, signature, signer: user.profile.fullName, payTo: [] });
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Kwitansi ${receiptNumber(d)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
