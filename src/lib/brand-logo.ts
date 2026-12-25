import "server-only";
import * as icons from "simple-icons";
import { wordLook } from "@/components/word-look";

// Brand logos for bills, matched from what the owner typed (simple-icons,
// CC0, ~3,500 brands; runs on the server, nothing is fetched from outside).
// Brands it doesn't know (PLN, IndiHome, Midtrans…) keep the bill-type icon.

// A real logo (path), or for brands the set doesn't know, a lettered tile
// in a steady colour picked from the name (letters).
export type BrandLogo = { title: string; hex: string; path?: string; letters?: string; src?: string };

// Logos the free set lacks, taken from the brand's own site (public/logos).
const OWN: BrandLogo[] = [{ title: "Midtrans", hex: "#ffffff", src: "/logos/midtrans.png" }];

const LETTER_COLORS = ["#1f5fbf", "#0e7a6d", "#b4472b", "#7a4bc2", "#a0601a", "#2f6f3a", "#b0306a", "#335a7a"];
function lettered(name: string): BrandLogo | null {
  const first = name.split(/\s+(?:or|atau|dan|and)\s+|[/,&+|(]/i)[0]?.trim() ?? "";
  const words = norm(first).split(" ").filter(Boolean);
  if (!words.length) return null;
  const letters = (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
  let h = 2166136261;
  for (const c of first.toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return { title: first, hex: LETTER_COLORS[h % LETTER_COLORS.length], letters };
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

let index: Map<string, BrandLogo> | null = null;
function lookup(): Map<string, BrandLogo> {
  if (index) return index;
  index = new Map();
  for (const icon of Object.values(icons) as unknown[]) {
    const i = icon as { title?: string; hex?: string; path?: string };
    if (i?.title && i.path && i.hex) index.set(norm(i.title), { title: i.title, hex: `#${i.hex}`, path: i.path });
  }
  for (const o of OWN) index.set(norm(o.title), o);
  return index;
}

// "Atas nama": each alternative ("Cloudflare or Firebase", "A / B") is
// tried whole, then by its leading words ("Google Play Console" → Google
// Play). A one-word guess needs 4+ letters, so short words don't match.
function fromAccount(text: string): BrandLogo | null {
  const map = lookup();
  for (const alt of text.split(/\s+(?:or|atau|dan|and)\s+|[/,&+|]/i)) {
    const words = norm(alt).split(" ").filter(Boolean);
    for (let n = words.length; n >= 1; n--) {
      const key = words.slice(0, n).join(" ");
      if (n === 1 && key.length < 4) continue;
      const hit = map.get(key);
      if (hit) return hit;
    }
  }
  return null;
}

// Logo for a bill: from "atas nama" first, then the bill's own name when it
// is exactly a brand ("Supabase"); an "atas nama" the set doesn't know gets
// a lettered tile (Midtrans → "MI"). Pay to a person never gets a logo.
// Electricity, internet and water keep their own icon when the provider isn't a
// known brand (often a person's name): letters would say less.
const UTILITY = /listrik|electric|\b(pln|token|pdam|pam|air|water)\b|wi-?fi|internet/i;

export function brandLogo(category: string, accountName: string | null | undefined, billName: string | null | undefined): BrandLogo | null {
  if (category === "gaji_penjaga") return null;
  const fromName = billName ? (lookup().get(norm(billName)) ?? null) : null;
  if (accountName?.trim()) {
    const utility = ["listrik_gedung", "internet", "air_pam"].includes(category) || UTILITY.test(`${billName ?? ""} ${accountName}`);
    return fromAccount(accountName) ?? fromName ?? (utility ? null : lettered(accountName));
  }
  if (fromName || !billName?.trim() || category !== "layanan_online") return fromName;
  // An online service without "atas nama": the brand may sit inside the name
  // ("Langganan Canva Pro"). No brand and no word icon: its first letters.
  const bare = billName.replace(/^\s*((langganan|bayar|biaya|paket|akun|hosting|domain|subscription)\s+)+/i, "");
  return fromAccount(bare) ?? (wordLook(billName) ? null : lettered(bare));
}
