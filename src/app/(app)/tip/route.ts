import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { planHas } from "@/lib/plan";
import { createClient } from "@/lib/supabase/server";
import { TIPS, TRIAL_OFFER, nextTip, type TipFacts } from "@/lib/tips";

const say = (tip: unknown) => NextResponse.json(tip, { headers: { "Cache-Control": "private, no-store" } });

// Asked by feature-tip.tsx once a page has settled, so no page waits for it.
export async function GET(request: NextRequest) {
  const { profile, plan } = await getCurrentUser();
  if (profile?.role !== "owner" || !plan?.can_write || plan.waiting || plan.closing_on) return say(null);
  const { data } = await (await createClient()).rpc("tip_facts");
  return say(nextTip(data as TipFacts | null, planHas(plan, "pro"), request.nextUrl.searchParams.has("now"), request.nextUrl.searchParams.has("phone")));
}

export async function POST(request: NextRequest) {
  const key = (await request.text()).slice(0, 40);
  if (key === TRIAL_OFFER || TIPS.some((x) => x.key === key)) await (await createClient()).rpc("tip_seen", { p_key: key });
  return say(null);
}
