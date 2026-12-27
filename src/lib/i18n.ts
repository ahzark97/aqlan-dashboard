import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { HOUSE_COOKIE, LANG_COOKIE, isLang, makeT, type Lang, type T } from "./i18n-shared";

// Server side: the language saved on this device (cookie), Indonesian by default.
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "id";
}

// What getT found out, for the small parts of a page that only get `lang`.
const found = cache(() => ({ house: false }));
export const pageT = (lang: Lang): T => makeT(lang, found().house);

// Inside the app a kontrakan reads "rumah" for "kamar"; public pages pass false.
export async function getT(app = true): Promise<{ t: T; lang: Lang }> {
  const lang = await getLang();
  const house = app && (await cookies()).get(HOUSE_COOKIE)?.value === "1";
  if (house) found().house = true;
  return { t: makeT(lang, house), lang };
}

// Browser tab title in the chosen language; the root layout puts "Kozin | " in front.
export async function titled(id: string, en: string): Promise<Metadata> {
  const { t } = await getT();
  return { title: t(id, en) };
}
