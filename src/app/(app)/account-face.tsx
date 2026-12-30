import { cache, Suspense } from "react";
import { getCurrentUser, sources } from "@/lib/auth";
import { loadKosCard } from "@/lib/kos-profile";
import { createClient } from "@/lib/supabase/server";

// Name, types and logo of this kos, once per page however many places ask.
export const kosCard = cache(async () => loadKosCard(await createClient(), (await sources()).kos));

// The round picture of whoever is signed in: an owner gets the kos logo once
// there is one, everyone else the first letter of their name.
export async function AccountFace({ size }: { size: "small" | "big" }) {
  const { profile, email } = await getCurrentUser();
  const letter = <Circle size={size}>{(profile?.fullName ?? email ?? "K").trim().charAt(0).toUpperCase()}</Circle>;
  return profile?.role === "owner" ? <Suspense fallback={letter}><Logo size={size} letter={letter} /></Suspense> : letter;
}

const SIZE = { small: "h-9 w-9 text-sm", big: "h-14 w-14 text-xl" };
const Circle = ({ size, children }: { size: "small" | "big"; children: string }) => (
  <span aria-hidden="true" className={"grid shrink-0 place-items-center rounded-full bg-gold-500 font-display font-bold text-on-gold " + SIZE[size]}>{children}</span>
);

// The whole logo on white, also a wide one; only the outer corners are rounded off.
async function Logo({ size, letter }: { size: "small" | "big"; letter: React.ReactNode }) {
  const { logoUrl } = await kosCard();
  if (!logoUrl) return letter;
  // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
  return <img src={logoUrl} alt="" className={"shrink-0 rounded-full bg-[#fff] object-contain p-0.5 ring-1 ring-stone-200 " + SIZE[size]} />;
}
