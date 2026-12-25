import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { INVOICE_COLUMNS, toInvoice, todayJakarta } from "@/lib/invoices";
import { listPayouts, payoutLine } from "@/lib/payout";
import { billNumber, billPdf, receiptNumber, receiptPdf } from "@/lib/pdf/bill";
import { loadFile, loadSignature } from "@/lib/signature";
import { createClient } from "@/lib/supabase/server";

// The bill as a PDF, or with ?bayar=<payment id> that payment's receipt.
// Made fresh each time and never stored; owners only.
const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(req: NextRequest, { params }: RouteContext<"/pembayaran/[id]/pdf">) {
  const user = await getCurrentUser();
  if (user.profile?.role !== "owner") return new NextResponse("Tidak ada akses", { status: 403 });
  const { id } = await params;
  const payment = req.nextUrl.searchParams.get("bayar");
  if (!UUID.test(id) || (payment && !UUID.test(payment))) return new NextResponse("Tidak ditemukan", { status: 404 });

  const supabase = await createClient();
  const settings = async () => {
    const { data } = await supabase.from("property_settings").select("property_name, logo_path, bank_name, bank_account_number, bank_account_holder").maybeSingle();
    return { s: data, logo: data?.logo_path ? await loadFile(supabase, "kos-logo", data.logo_path) : null };
  };
  // All at once: each trip to the database can take a while on a slow line.
  const [{ data: row }, { data: paid }, { s, logo }, payouts, signature] = await Promise.all([
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("payments").select("id, amount, paid_on, method, method_label, payer_name").eq("invoice_id", id).is("voided_at", null).order("recorded_at"),
    settings(),
    listPayouts(supabase),
    payment ? loadSignature(supabase) : null, // bills carry none
  ]);
  if (!row || row.status === "void") return new NextResponse("Tidak ditemukan", { status: 404 });
  const inv = toInvoice(row);
  const list = paid ?? [];
  const at = payment ? list.findIndex((p) => p.id === payment) : -1;
  // No such payment (or it was voided); or nothing left to bill.
  if (payment ? at < 0 : inv.remaining <= 0) return new NextResponse("Tidak ditemukan", { status: 404 });

  const from = {
    kos: s?.property_name?.trim() || "Kos",
    logo,
    signature,
    signer: user.profile.fullName,
    payTo: [
      s?.bank_name && s.bank_account_number ? `${s.bank_name} ${s.bank_account_number}${s.bank_account_holder ? ` a.n. ${s.bank_account_holder}` : ""}` : null,
      ...payouts.map(payoutLine),
    ].filter((x): x is string => Boolean(x)),
  };

  let bytes: Uint8Array, name: string;
  if (payment) {
    const p = { ...list[at], amount: Number(list[at].amount), paidSoFar: list.slice(0, at + 1).reduce((sum, x) => sum + Number(x.amount), 0) };
    [bytes, name] = [await receiptPdf(inv, p, from), `Kwitansi ${receiptNumber(p)}`];
  } else {
    [bytes, name] = [await billPdf(inv, from, todayJakarta()), `Tagihan ${billNumber(inv)}`];
  }
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
