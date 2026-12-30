"use server";

import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { HOUSE_COOKIE } from "@/lib/i18n-shared";
import { PROPERTY_COOKIE } from "@/lib/properties";
import { createClient } from "@/lib/supabase/server";

// This browser opens that property from now on. The database checks every
// request again: the cookie is only a wish.
async function open(id: string, house: boolean) {
  const jar = await cookies(), year = { path: "/", maxAge: 31536000, sameSite: "lax" } as const;
  jar.set(PROPERTY_COOKIE, id, { ...year, httpOnly: true, secure: process.env.NODE_ENV === "production" });
  jar.set(HOUSE_COOKIE, house ? "1" : "0", year); // "kamar" or "rumah" in the texts
}

export async function openProperty(id: string): Promise<string | null> {
  const [{ t }, { places }] = await Promise.all([getT(), getCurrentUser()]);
  const place = places.find((p) => p.id === id);
  if (!place) return t("Properti ini tidak bisa dibuka lagi. Muat ulang halaman.", "You can't open this property any more. Reload the page.");
  await open(place.id, place.category === "kontrakan");
  return null;
}

export async function addProperty(name: string): Promise<string | null> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_property", { p_name: String(name).slice(0, 100) });
  if (error) return friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again."));
  await open(String(data), false);
  return null;
}
