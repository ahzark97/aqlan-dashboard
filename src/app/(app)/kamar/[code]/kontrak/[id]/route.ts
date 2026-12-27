import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { Contract } from "@/lib/contract";
import { contractFile, contractPdf } from "@/lib/pdf/contract";
import { loadFile } from "@/lib/signature";
import { createClient } from "@/lib/supabase/server";

// The owner's copy of a contract, as a PDF: the version with e-meterai if
// there is one, or the plain one with ?asli=1.
export async function GET(req: NextRequest, { params }: RouteContext<"/kamar/[code]/kontrak/[id]">) {
  const user = await getCurrentUser();
  if (user.profile?.role !== "owner") return new Response("Tidak ada akses", { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Tidak ditemukan", { status: 404 });
  const supabase = await createClient();
  if (!req.nextUrl.searchParams.has("asli")) {
    const { data: x } = await supabase.from("contracts").select("room_code, stamped_pdf").eq("id", id).not("stamped_at", "is", null).maybeSingle();
    if (x?.stamped_pdf) return contractFile({ room: x.room_code }, new Uint8Array(Buffer.from(x.stamped_pdf, "base64")), true);
  }
  const [{ data: c }, { data: s }] = await Promise.all([
    supabase.from("contracts").select("kos_name, room_code, tenant_name, body, rules, fingerprint, owner_name, owner_signature, created_at, signed_name, tenant_signature, signed_at").eq("id", id).maybeSingle(),
    supabase.from("property_settings").select("logo_path").maybeSingle(),
  ]);
  if (!c) return new Response("Tidak ditemukan", { status: 404 });
  const contract: Contract = { ...c, kos: c.kos_name, room: c.room_code, tenant: c.tenant_name, owner: c.owner_name, sent_at: c.created_at };
  return contractFile(contract, await contractPdf(contract, s?.logo_path ? await loadFile(supabase, "kos-logo", s.logo_path) : null));
}
