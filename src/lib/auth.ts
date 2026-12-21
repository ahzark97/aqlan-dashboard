import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "owner" | "staff";

export type CurrentUser = {
  id: string;
  email: string | null;
  // null = logged in, but the owner hasn't activated this account yet
  // (no row in public.profiles). Such a user can read nothing.
  profile: { fullName: string; role: Role } | null;
};

// The one place that decides who is logged in. Verifies the session token
// (getClaims, never getSession) and loads the role from public.profiles.
// Not cached across requests on purpose: this app holds private data.
// React's cache() only dedupes calls within a single request.
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    profile: profile ? { fullName: profile.full_name, role: profile.role as Role } : null,
  };
});

// For Server Actions: re-check the session and role inside every action
// instead of trusting the page that called it.
export async function requireActiveUser(): Promise<CurrentUser & { profile: NonNullable<CurrentUser["profile"]> }> {
  const user = await getCurrentUser();
  if (!user.profile) redirect("/");
  return user as CurrentUser & { profile: NonNullable<CurrentUser["profile"]> };
}

// Money (rent, bills, payments, reports, prices) is for owners only.
export async function isOwner(): Promise<boolean> {
  const user = await getCurrentUser();
  return user.profile?.role === "owner";
}
