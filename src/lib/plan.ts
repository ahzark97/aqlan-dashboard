import type { Plan } from "@/lib/site";

// What a kos may use, from public.my_plan() (migration 0058). The database
// enforces rooms, staff and read-only; the page locks follow the plan
// contents in site.ts.
export type KosPlan = {
  property: string;
  plan: Plan["id"];
  comped: boolean;
  trial_until: string | null;
  paid_until: string | null;
  can_write: boolean;
};

const RANK: Record<Plan["id"], number> = { free: 0, basic: 1, pro: 2, juragan: 3 };

// null = not known (the database isn't migrated yet): lock nothing.
export const planHas = (plan: KosPlan | null, needs: "basic" | "pro") => !plan || plan.comped || RANK[plan.plan] >= RANK[needs];

// Days left in the free trial (14 on the first day, 0 on the last); null when
// not on a trial.
export function trialDaysLeft(plan: KosPlan | null, today: string): number | null {
  if (!plan?.trial_until || plan.comped || plan.trial_until < today) return null;
  return Math.round((Date.parse(plan.trial_until) - Date.parse(today)) / 86_400_000);
}
