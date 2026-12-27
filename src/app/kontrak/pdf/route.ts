import type { NextRequest } from "next/server";
import type { Contract } from "@/lib/contract";
import { contractFile, contractPdf } from "@/lib/pdf/contract";
import { inviteCode } from "@/lib/signup";
import { createClient } from "@/lib/supabase/server";

// The tenant's copy, once signed. The code in the address is the key.
export async function GET(req: NextRequest) {
  const code = inviteCode(req.nextUrl.searchParams.get("kode"));
  const supabase = await createClient();
  const { data } = code ? await supabase.rpc("contract_open", { p_token: code }) : { data: null };
  const contract = data as Contract | null;
  if (!contract?.signed_at) return new Response("Tidak ditemukan", { status: 404 });
  if (contract.stamped_at) {
    const { data: pdf } = await supabase.rpc("contract_stamped", { p_token: code });
    if (pdf) return contractFile(contract, new Uint8Array(Buffer.from(pdf as string, "base64")), true);
  }
  return contractFile(contract, await contractPdf(contract, null));
}
