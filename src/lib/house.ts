import "server-only";
import { cache } from "react";
import { getCurrentUser, sources } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Kontrakan (docs/KONTRAKAN-SPEC.md): is this kos a set of whole houses, and
// how long is one rent period for each stay. False, and one month for
// everyone, until migration 0071 is in the database.
export const isHouse = async (): Promise<boolean> => (await getCurrentUser()).plan?.category === "kontrakan";

export type Term = { months: number; household: number | null };
export const rentTerms = cache(async (): Promise<Map<string, Term>> => {
  if (!(await isHouse())) return new Map();
  const { data } = await (await createClient()).from((await sources()).stays).select("id, rent_months, household").in("status", ["active", "booked"]);
  return new Map((data ?? []).map((r) => [r.id as string, { months: Number(r.rent_months), household: r.household as number | null }]));
});
export const termOf = async (tenancyId: string): Promise<Term> => (await rentTerms()).get(tenancyId) ?? { months: 1, household: null };

// What a new tenant starts with (Pengaturan → Harga).
const settings = cache(async () => {
  if (!(await isHouse())) return null;
  return (await (await createClient()).from((await sources()).kos).select("rent_months, renew_days").maybeSingle()).data;
});
export const defaultTerm = async (): Promise<number> => Number((await settings())?.rent_months ?? 1);
// How long before a period ends the Dashboard says so.
export const renewDays = async (): Promise<number> => Number((await settings())?.renew_days ?? 60);
