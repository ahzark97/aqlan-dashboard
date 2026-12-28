import "server-only";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// Is "Sign in with Google" switched on in Supabase? The buttons follow that
// switch by themselves, so none of them ever leads to an error page.
// A slow or failed check is never remembered as "off": the last real answer
// stands, and the next visit asks again.
let last = false;

export async function googleOn(): Promise<boolean> {
  await connection(); // ask when someone visits, not while building
  try {
    last = await ask();
  } catch {
    // no answer this time
  }
  return last;
}

// Throws when there is no answer, because only an answer may be cached.
async function ask(): Promise<boolean> {
  "use cache";
  cacheLife("minutes");
  const r = await fetch(`${supabaseUrl()}/auth/v1/settings`, { headers: { apikey: supabaseKey() }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`Supabase settings: ${r.status}`);
  const { external } = (await r.json()) as { external?: { google?: boolean } };
  return external?.google === true;
}
