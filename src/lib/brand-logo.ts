import "server-only";
import * as icons from "simple-icons";

// Brand logos for bills, matched from what the owner typed (simple-icons,
// CC0, ~3,500 brands; runs on the server, nothing is fetched from outside).
// Brands it doesn't know (PLN, IndiHome, Midtrans…) keep the bill-type icon.

export type BrandLogo = { title: string; hex: string; path: string };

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
// is exactly a brand ("Supabase"). Pay to a person never gets a logo.
export function brandLogo(category: string, accountName: string | null | undefined, billName: string | null | undefined): BrandLogo | null {
  if (category === "gaji_penjaga") return null;
  if (accountName?.trim()) {
    const hit = fromAccount(accountName);
    if (hit) return hit;
  }
  return billName ? (lookup().get(norm(billName)) ?? null) : null;
}
