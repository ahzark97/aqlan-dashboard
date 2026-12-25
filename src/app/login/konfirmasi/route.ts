import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { SITE } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

// Step 2: the link in the email lands here. It carries either a one-time
// token (token_hash, when the email template is set up for it) or a PKCE
// code. Either way it becomes a session, then the person goes on to `next`.
// Google sign-in (?lewat=google) comes back here too, with a PKCE code.
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");
  const rawNext = url.searchParams.get("next") ?? "/login/atur-sandi";
  // Only same-site paths, never another host.
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\") ? rawNext : "/login/atur-sandi";

  const supabase = await createClient();
  let ok = false;
  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  const google = url.searchParams.get("lewat") === "google";
  // The terms version agreed to under the Google button, noted once.
  if (ok && google) {
    const { data } = await supabase.auth.getClaims();
    if (data?.claims && !data.claims.user_metadata?.terms) await supabase.auth.updateUser({ data: { terms: SITE.legal.updated } });
  }

  const to = url.clone();
  to.search = "";
  if (ok) {
    const target = new URL(next, url.origin);
    to.pathname = target.pathname;
    to.search = target.search;
  } else if (google) {
    to.pathname = "/login";
    to.searchParams.set("google", url.searchParams.get("error_code") === "signup_disabled" ? "belum" : "gagal");
  } else if (/^\/(mulai|gabung)\b/.test(next)) {
    to.pathname = "/login";
    to.searchParams.set("email", "terkonfirmasi");
  } else {
    to.pathname = "/login/lupa";
    to.searchParams.set("tautan", "kedaluwarsa");
  }
  return NextResponse.redirect(to);
}
