import "server-only";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// A session that came from a password-reset email link in the last hour.
// Such a person has forgotten the old password, so it isn't asked for.
// Any other signed-in session must type the old password to change it.
const RESET_WINDOW_SECONDS = 60 * 60;

export function cameFromResetLink(claims: Record<string, unknown> | undefined): boolean {
  const amr = claims?.amr;
  if (!Array.isArray(amr)) return false;
  const now = Math.floor(Date.now() / 1000);
  return amr.some((entry) => {
    if (typeof entry !== "object" || entry === null) return false;
    const { method, timestamp } = entry as { method?: unknown; timestamp?: unknown };
    return (
      (method === "recovery" || method === "otp") &&
      typeof timestamp === "number" &&
      now - timestamp < RESET_WINDOW_SECONDS
    );
  });
}

// Checks the old password with a throwaway client that sets no cookies, so
// the signed-in session in the browser is untouched. The short-lived session
// it creates is ended straight away.
export async function oldPasswordIsRight(email: string, password: string): Promise<boolean> {
  if (!email || !password) return false;
  const plain = createPlainClient(supabaseUrl(), supabaseKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await plain.auth.signInWithPassword({ email, password });
  if (error) return false;
  await plain.auth.signOut({ scope: "local" });
  return true;
}
