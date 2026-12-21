import "server-only";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LANG_COOKIE, isLang, makeT, type Lang, type T } from "./i18n-shared";

// Server side: the language saved on this device (cookie), Indonesian by default.
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "id";
}

export async function getT(): Promise<{ t: T; lang: Lang }> {
  const lang = await getLang();
  return { t: makeT(lang), lang };
}

// Browser tab title in the chosen language; the root layout puts "Kozin | " in front.
export async function titled(id: string, en: string): Promise<Metadata> {
  const lang = await getLang();
  return { title: lang === "en" ? en : id };
}
