import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { KosPlan } from "@/lib/plan";
import type { Place, Places } from "@/lib/properties";

export type Role = "owner" | "staff";
// The kinds of staff (0086, 0087, docs/ROLES-SPEC.md).
export type StaffRole = "cleaner" | "caretaker" | "admin";

export type CurrentUser = {
  id: string;
  email: string | null;
  // null = logged in, but the owner hasn't activated this account yet
  // (no row in public.profiles). Such a user can read nothing.
  profile: { fullName: string; role: Role; staffRole: StaffRole | null; manages: boolean; finance: boolean; reports: boolean } | null;
  // Worked at a kos before; the owner has stopped this person's access.
  removed: boolean;
  // Not (any more) at the property this browser has open, but at another one.
  elsewhere: boolean;
  places: Place[]; // every property of this person
  mayAdd: boolean; // one more property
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

  const [{ data: row }, { data: plan }, { data: needsCode }, { data: known }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", claims.sub).maybeSingle(),
    supabase.rpc("my_plan"),
    supabase.rpc("needs_code"),
    supabase.rpc("my_places"), // nothing until 0099 is in the database
  ]);
  // Two-step sign-in: the password was right, the code is still missing. The
  // database gives nothing until then (0075).
  if (needsCode === true) redirect("/login/kode");
  // Since 0099 the role comes from the property on screen; the row in profiles
  // only holds the role at someone's first property.
  const places = (known as Places | null) ?? null;
  const first = row?.active === false ? null : row;
  const profile = places?.list.length ? places.me : first;

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    profile: profile ? access(profile) : null,
    removed: row?.active === false && !places?.list.length,
    elsewhere: Boolean(places?.list.length && !places.me),
    places: places?.list ?? [],
    mayAdd: places?.may_add === true,
    plan: (plan as KosPlan | null) ?? null,
  };
});

// What the row in public.profiles means. manages: the owner, or an admin who
// runs the kos day to day. finance: may look at bills and costs. reports: may
// also see the profit (for an admin that is what the owner switches on).
function access(p: { full_name: string; role: string; staff_role?: string | null; sees_finance?: boolean | null }) {
  const owner = p.role === "owner", staffRole = owner ? null : ((p.staff_role ?? "caretaker") as StaffRole), admin = staffRole === "admin", sees = p.sees_finance === true;
  return { fullName: p.full_name, role: p.role as Role, staffRole, manages: owner || admin, finance: owner || admin || sees, reports: owner || sees };
}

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

// The daily work with money and tenants: the owner, or an admin.
export async function manages(): Promise<boolean> {
  return (await getCurrentUser()).profile?.manages === true;
}
// Rooms and tasks only, never who lives there.
export async function isCleaner(): Promise<boolean> {
  return (await getCurrentUser()).profile?.staffRole === "cleaner";
}
export async function seesReports(): Promise<boolean> {
  return (await getCurrentUser()).profile?.reports === true;
}

// Where stays and the kos's own details are read. Who may not see the money reads
// views with the same columns, in which every amount and bank detail is empty
// (0088); the database keeps the tables themselves closed to them (0089).
export async function sources(): Promise<{ stays: "tenancies" | "stays"; kos: "property_settings" | "kos_info" }> {
  return (await seesMoney()) ? { stays: "tenancies", kos: "property_settings" } : { stays: "stays", kos: "kos_info" };
}

// Looking at the money: owners, and staff the owner allowed (Data Kos → Staf,
// migration 0061). The database applies the same rule.
export async function seesMoney(): Promise<boolean> {
  const user = await getCurrentUser();
  return user.profile?.finance === true;
}
