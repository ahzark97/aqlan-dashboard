import "server-only";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// Is "Sign in with Google" switched on in Supabase? The buttons follow that
// switch by themselves, so none of them ever leads to an error page.
export async function googleOn(): Promise<boolean> {
  await connection(); // ask when someone visits, not while building
  return ask();
}

async function ask(): Promise<boolean> {
  "use cache";
  cacheLife("minutes");
  try {
    const r = await fetch(`${supabaseUrl()}/auth/v1/settings`, { headers: { apikey: supabaseKey() }, signal: AbortSignal.timeout(2500) });
    if (!r.ok) return false;
    const { external } = (await r.json()) as { external?: { google?: boolean } };
    return external?.google === true;
  } catch {
    return false;
  }
}
