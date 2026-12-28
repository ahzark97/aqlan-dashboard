import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { readWifis } from "@/lib/wa-library";
import type { SecretValues } from "./secrets-form";

// WiFi and gate code, owner only. Null when it can't be read.
export async function loadSecrets(supabase: Awaited<ReturnType<typeof createClient>>): Promise<SecretValues | null> {
  const [{ data, error }, extra, { data: rooms }] = await Promise.all([
    supabase.from("kos_secrets").select("wifi_name, wifi_password, gate_code").maybeSingle(),
    supabase.from("kos_secrets").select("wifi_more").maybeSingle(), // fails until 0081 is in the database
    supabase.from("rooms").select("floor"),
  ]);
  if (error) return null;
  return {
    wifiName: data?.wifi_name ?? "", wifiPassword: data?.wifi_password ?? "", gateCode: data?.gate_code ?? "",
    more: extra.error ? null : readWifis(extra.data?.wifi_more),
    floors: [...new Set((rooms ?? []).map((r) => Number(r.floor)))].sort((a, b) => a - b),
  };
}
