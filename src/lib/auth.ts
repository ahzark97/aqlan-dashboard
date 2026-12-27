import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { KosPlan } from "@/lib/plan";

export type Role = "owner" | "staff";

export type CurrentUser = {
  id: string;
  email: string | null;
  // null = logged in, but the owner hasn't activated this account yet
  // (no row in public.profiles). Such a user can read nothing.
  profile: { fullName: string; role: Role; finance: boolean } | null;
  // Worked at a kos before; the owner has stopped this person's access.
  removed: boolean;
  plan: KosPlan | null;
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

  const [{ data: row }, { data: plan }, { data: needsCode }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", claims.sub).maybeSingle(),
    supabase.rpc("my_plan"),
    supabase.rpc("needs_code"),
  ]);
  // Two-step sign-in: the password was right, the code is still missing. The
  // database gives nothing until then (0075).
  if (needsCode === true) redirect("/login/kode");
  const profile = row?.active === false ? null : row;

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    profile: profile ? { fullName: profile.full_name, role: profile.role as Role, finance: profile.role === "owner" || profile.sees_finance === true } : null,
    removed: row?.active === false,
    plan: (plan as KosPlan | null) ?? null,
  };
});

// For Server Actions: re-check the session and role inside every action
// instead of trusting the page that called it. After a trial or paid period
// nothing can be saved (the database refuses too): explain that instead.
export async function requireActiveUser(): Promise<CurrentUser & { profile: NonNullable<CurrentUser["profile"]> }> {
  const user = await getCurrentUser();
  if (!user.profile) redirect("/");
  if (user.plan && !user.plan.can_write) redirect("/langganan");
  return user as CurrentUser & { profile: NonNullable<CurrentUser["profile"]> };
}

// Where a file goes in storage: each kos has its own folder, and the
// database refuses any other (migration 0058).
export async function kosFile(path: string): Promise<string> {
  const { plan } = await getCurrentUser();
  return plan ? `${plan.property}/${path}` : path;
}

// Changing money (rent, bills, payments, prices) is for owners only.
export async function isOwner(): Promise<boolean> {
  const user = await getCurrentUser();
  return user.profile?.role === "owner";
}

// Looking at the money: owners, and staff the owner allowed (Kos Saya → Staf,
// migration 0061). The database applies the same rule.
export async function seesMoney(): Promise<boolean> {
  const user = await getCurrentUser();
  return user.profile?.finance === true;
}
