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
  category?: "kos" | "kontrakan"; // since 0071
  waiting?: boolean; // signed up, not let in yet (0072)
  closing_on?: string | null; // the owner asked to delete the account: the day it goes (0091)
  close_open?: boolean; // may owners delete their account now? Kozin's owner decides (0092)
  kozin?: boolean; // the owner of Kozin's own kos
  left_out?: boolean | null; // follows another property, whose plan holds only one (0100)
};

const RANK: Record<Plan["id"], number> = { free: 0, pro: 1, juragan: 2 };

// null = not known (the database isn't migrated yet): lock nothing.
export const planHas = (plan: KosPlan | null, needs: "pro") => !plan || plan.comped || RANK[plan.plan] >= RANK[needs];

// The plan to put a mark on: an owner's Pro or Juragan. Not for staff, whose
// menu shouldn't tell what the owner pays for.
export const paidPlan = (user: { plan: KosPlan | null; profile: { role: string } | null }): "pro" | "juragan" | null =>
  user.profile?.role === "owner" && user.plan && !user.plan.left_out && user.plan.plan !== "free" ? user.plan.plan : null;

// Whole pages that come with Pro. Free owners see them in the menu with a
// "Pro" tag, and a sample inside.
const PRO_PAGES = ["/bill", "/fasilitas", "/tugas", "/laporan", "/kamar/kalender"];
export const isProPage = (href: string) => PRO_PAGES.includes(href.split(/[?#]/)[0]);

// How many staff the plan holds (migration 0061 enforces it); null = no limit.
export const staffLimit = (plan: KosPlan | null): number | null => (!plan || plan.comped || plan.plan === "juragan" ? null : plan.plan === "pro" ? 3 : 0);

// Days left of a paid plan in its last week, else null. Owners renew by hand.
export function paidDaysLeft(plan: KosPlan | null, today: string): number | null {
  if (!plan?.paid_until || plan.comped || plan.plan === "free" || trialDaysLeft(plan, today) !== null) return null;
  const left = Math.round((Date.parse(plan.paid_until) - Date.parse(today)) / 86_400_000);
  return left >= 0 && left <= 7 ? left : null;
}

// Days left in the free trial (14 on the first day, 0 on the last); null when
// not on a trial.
export function trialDaysLeft(plan: KosPlan | null, today: string): number | null {
  if (!plan?.trial_until || plan.comped || plan.trial_until < today) return null;
  return Math.round((Date.parse(plan.trial_until) - Date.parse(today)) / 86_400_000);
}
