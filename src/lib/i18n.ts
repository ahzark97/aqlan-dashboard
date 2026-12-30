import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { PAGE_HEADER, readPage } from "./properties";
import { HOUSE_COOKIE, LANG_COOKIE, countryOf, firstLang, isLang, makeT, type Lang, type T } from "./i18n-shared";

// Server side: the language saved on this device (cookie), else see firstLang.
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(v)) return v;
  const h = await headers();
  // On Netlify the country is in its own context; the headers are a second try.
  const here = (globalThis as { Netlify?: { context?: { geo?: { country?: { code?: string } } } } }).Netlify?.context?.geo?.country?.code;
  return firstLang(h.get("accept-language"), countryOf(h.get("x-nf-geo"), here ?? h.get("x-country")), h.get("user-agent"));
}

// What getT found out, for the small parts of a page that only get `lang`.
const found = cache(() => ({ house: false }));
export const pageT = (lang: Lang): T => makeT(lang, found().house);

// Inside the app a kontrakan reads "rumah" for "kamar"; public pages pass false.
export async function getT(app = true): Promise<{ t: T; lang: Lang }> {
  const lang = await getLang();
  // A tab says what it is showing itself: another tab may have another property open.
  const page = app ? readPage((await headers()).get(PAGE_HEADER)) : null;
  const house = app && (page ? page.house : (await cookies()).get(HOUSE_COOKIE)?.value === "1");
  if (house) found().house = true;
  return { t: makeT(lang, house), lang };
}

// Browser tab title in the chosen language; the root layout puts "Kozin | " in front.
export async function titled(id: string, en: string): Promise<Metadata> {
  const { t } = await getT();
  return { title: t(id, en) };
}
