// The posters and signs an owner can print: what each starts with, and the
// plain rules for colours and for fitting text. Tested in tests/poster.test.mjs.
export type IconName = "container" | "fridge" | "trash" | "toilet" | "water" | "shower" | "clean" | "smoke" | "quiet" | "clock" | "lock" | "key" | "light" | "plug" | "fire" | "pet" | "guests" | "money" | "cctv" | "wifi" | "shoe" | "bike" | "laundry" | "hand" | "door" | "mold" | "cook" | "package" | "heart" | "fan";
export type Rule = { icon: IconName; no: boolean; text: string; small: string };
export type Colors = { main: string; accent: string; paper: string };
export type Kind = "rules" | "sign" | "rent" | "text" | "wifi";
export type Poster = {
  kind: Kind;
  title: string; // rules, text: the two words of the heading
  title2: string;
  rules: Rule[];
  icon: IconName; // sign
  no: boolean;
  stripes: boolean;
  lines: string; // sign, rent: large text, one line each
  sub: string; // rent: "Khusus putri"
  phone: string;
  body: string; // text
  network: string;
  password: string;
  colors: Colors;
};
export type TemplateId = "kulkas" | "toilet" | "dapur" | "tata-tertib" | "sepatu" | "disewakan" | "rokok" | "tenang" | "cctv" | "wifi";

export const PALETTES: { name: [string, string]; colors: Colors }[] = [
  { name: ["Hijau tua", "Deep teal"], colors: { main: "#0e4b50", accent: "#e0b36a", paper: "#faf6ed" } },
  { name: ["Hitam putih", "Black and white"], colors: { main: "#111111", accent: "#f5f5f5", paper: "#ffffff" } },
  { name: ["Rambu", "Warning sign"], colors: { main: "#1d1d1b", accent: "#ffc200", paper: "#ffffff" } },
  { name: ["Biru", "Blue"], colors: { main: "#17386b", accent: "#ffc857", paper: "#f4f7fc" } },
  { name: ["Merah bata", "Brick red"], colors: { main: "#8c2f23", accent: "#f6c667", paper: "#fdf5ef" } },
  { name: ["Hijau daun", "Leaf green"], colors: { main: "#2c5a35", accent: "#f2d06b", paper: "#f6f8ef" } },
  { name: ["Merah muda", "Pink"], colors: { main: "#9c2f62", accent: "#ffd4a8", paper: "#fff5f8" } },
  { name: ["Ungu", "Purple"], colors: { main: "#4a3278", accent: "#f7c873", paper: "#f8f5fd" } },
];
const [TEAL, MONO, WARN] = PALETTES.map((p) => p.colors);
const base: Omit<Poster, "kind" | "colors"> = { title: "Aturan", title2: "", rules: [], icon: "hand", no: false, stripes: false, lines: "", sub: "", phone: "", body: "", network: "", password: "" };
const r = (icon: IconName, text: string, no = false, small = ""): Rule => ({ icon, no, text, small });

export const TEMPLATES: { id: TemplateId; name: [string, string]; start: Poster }[] = [
  { id: "kulkas", name: ["Aturan kulkas", "Fridge rules"], start: { ...base, kind: "rules", title2: "Kulkas", colors: TEAL, rules: [r("container", "Setiap penghuni dapat kontainer makanan"), r("fridge", "Ada ruang lebih? Boleh dipakai"), r("package", "Jangan melebihi kapasitas kulkas", true), r("mold", "Terlalu lama, busuk, berjamur? Segera ambil", false, "Agar tidak mencemari makanan lain")] } },
  { id: "toilet", name: ["Toilet dan air", "Toilet and water"], start: { ...base, kind: "rules", title2: "Toilet & Air", colors: TEAL, rules: [r("toilet", "Jangan buang sampah atau tisu ke kloset", true), r("trash", "Buang sampah di tempatnya"), r("shower", "Siram setelah dipakai"), r("smoke", "Dilarang merokok dan vape", true), r("clean", "Jaga tetap bersih dan kering"), r("water", "Pakai air dengan cermat, jangan boros")] } },
  { id: "dapur", name: ["Aturan dapur", "Kitchen rules"], start: { ...base, kind: "rules", title2: "Dapur", colors: TEAL, rules: [r("cook", "Cuci alat masak setelah dipakai"), r("fire", "Matikan kompor sebelum pergi"), r("trash", "Buang sisa makanan, jangan ke saluran air"), r("clean", "Lap meja dan kompor sampai bersih")] } },
  { id: "tata-tertib", name: ["Tata tertib", "House rules"], start: { ...base, kind: "text", title: "Tata", title2: "Tertib", colors: TEAL } },
  { id: "sepatu", name: ["Batas lepas sepatu", "Shoes off"], start: { ...base, kind: "sign", icon: "shoe", no: true, stripes: true, lines: "BATAS\nLEPAS\nSEPATU", colors: WARN } },
  { id: "disewakan", name: ["Kamar disewakan", "Room for rent"], start: { ...base, kind: "rent", lines: "KAMAR\nDISEWAKAN", colors: MONO } },
  { id: "rokok", name: ["Dilarang merokok", "No smoking"], start: { ...base, kind: "sign", icon: "smoke", no: true, lines: "DILARANG\nMEROKOK\nDAN VAPE", colors: WARN } },
  { id: "tenang", name: ["Jaga ketenangan", "Keep quiet"], start: { ...base, kind: "sign", icon: "quiet", lines: "HARAP\nTENANG", sub: "Setelah jam 22.00", colors: TEAL } },
  { id: "cctv", name: ["Area CCTV", "CCTV area"], start: { ...base, kind: "sign", icon: "cctv", stripes: true, lines: "AREA INI\nDIAWASI\nCCTV", colors: WARN } },
  { id: "wifi", name: ["Info WiFi", "WiFi details"], start: { ...base, kind: "wifi", title: "WiFi", title2: "Gratis", colors: TEAL } },
];
export const landscape = (k: Kind) => k === "sign" || k === "rent";
export const RULES_MAX = 8;

// ---- colours
const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const light = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + channel(parseInt(hex.slice(i, i + 2), 16)) * [0.2126, 0.7152, 0.0722][k], 0);
export function contrast(a: string, b: string): number {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
// The colour as chosen if it can be read there, else dark or white.
export const readable = (color: string, on: string, least = 3): string =>
  contrast(color, on) >= least ? color : contrast("#ffffff", on) >= contrast("#141414", on) ? "#ffffff" : "#141414";

// ---- text
export type Measure = (text: string, size: number, bold: boolean) => number;
export type Word = { text: string; bold: boolean };
export function wrapWords(words: Word[], size: number, width: number, measure: Measure): Word[][] {
  const lines: Word[][] = [];
  const gap = measure(" ", size, false);
  let line: Word[] = [], used = 0;
  for (const w of words) {
    const wide = measure(w.text, size, w.bold);
    if (line.length && used + gap + wide > width) { lines.push(line); line = []; used = 0; }
    used += (line.length ? gap : 0) + wide;
    line.push(w);
  }
  if (line.length) lines.push(line);
  return lines;
}
const plain = (text: string, bold: boolean): Word[] => text.split(/\s+/).filter(Boolean).map((t) => ({ text: t, bold }));

// The largest size at which the text fits: at most `most` lines, no word wider
// than the space.
export function fitText(text: string, o: { width: number; size: number; least: number; most: number; bold?: boolean }, measure: Measure): { size: number; lines: string[] } {
  const words = plain(text, o.bold ?? true);
  for (let size = o.size; ; size = Math.max(o.least, size * 0.94)) {
    const lines = wrapWords(words, size, o.width, measure);
    const ok = lines.length <= o.most && words.every((w) => measure(w.text, size, w.bold) <= o.width);
    if (!ok && size > o.least) continue;
    // Lines of about the same length look better than one lonely last word.
    let even = lines;
    for (let width = o.width * 0.95; lines.length > 1 && width > o.width * 0.4; width *= 0.95) {
      const next = wrapWords(words, size, width, measure);
      if (next.length > lines.length || words.some((w) => measure(w.text, size, w.bold) > width)) break;
      even = next;
    }
    return { size, lines: even.slice(0, o.most).map((l) => l.map((w) => w.text).join(" ")) };
  }
}

// House rules: "1. Kunci. Setiap penghuni…" becomes a number, a bold name and
// the rest. Text without a number stays a plain paragraph.
export type Para = { number: string; words: Word[] };
export function paragraphs(body: string): Para[] {
  return body.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const n = l.match(/^(\d{1,2})[.)]\s*(.+)$/);
    const text = n ? n[2] : l, head = text.match(/^([^.:]{2,45}[.:])\s+(\S.*)$/);
    return { number: n ? `${n[1]}.` : "", words: head ? [...plain(head[1], true), ...plain(head[2], false)] : plain(text, false) };
  });
}
// Everything on one page, as large as it can be. fits: false when even the
// smallest size is too much.
export function fitBody(body: string, o: { width: number; height: number; size: number; least: number; indent: number }, measure: Measure): { size: number; fits: boolean; paras: { number: string; lines: Word[][] }[] } {
  const all = paragraphs(body), numbered = all.some((p) => p.number);
  for (let size = o.size; ; size = Math.max(o.least, size - 1)) {
    const paras = all.map((p) => ({ number: p.number, lines: wrapWords(p.words, size, o.width - (numbered ? o.indent * size : 0), measure) }));
    const tall = paras.reduce((h, p) => h + p.lines.length * size * 1.32 + size * 0.6, 0);
    if (tall <= o.height || size <= o.least) return { size, fits: tall <= o.height, paras };
  }
}

export const wifiCode = (name: string, password: string) => {
  const safe = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
  return password ? `WIFI:T:WPA;S:${safe(name)};P:${safe(password)};;` : `WIFI:T:nopass;S:${safe(name)};;`;
};

// A saved poster may be old or damaged: keep only what still makes sense.
export function restore(saved: unknown, start: Poster): Poster {
  if (!saved || typeof saved !== "object") return start;
  const s = saved as Record<string, unknown>, out: Poster = { ...start };
  for (const k of ["title", "title2", "lines", "sub", "phone", "body"] as const) if (typeof s[k] === "string") out[k] = (s[k] as string).slice(0, 8000);
  for (const k of ["no", "stripes"] as const) if (typeof s[k] === "boolean") out[k] = s[k];
  if (typeof s.icon === "string" && ICONS.includes(s.icon as IconName)) out.icon = s.icon as IconName;
  if (Array.isArray(s.rules)) out.rules = s.rules.filter((x) => x && ICONS.includes(x.icon) && typeof x.text === "string").slice(0, RULES_MAX).map((x) => ({ icon: x.icon, no: x.no === true, text: x.text.slice(0, 120), small: typeof x.small === "string" ? x.small.slice(0, 120) : "" }));
  const c = s.colors as Partial<Colors> | undefined;
  if (c && isHex(c.main) && isHex(c.accent) && isHex(c.paper)) out.colors = { main: c.main, accent: c.accent, paper: c.paper };
  return out;
}
export const ICONS: IconName[] = ["container", "fridge", "package", "mold", "cook", "fire", "trash", "toilet", "water", "shower", "clean", "laundry", "smoke", "quiet", "clock", "shoe", "door", "lock", "key", "light", "plug", "fan", "pet", "guests", "money", "cctv", "wifi", "bike", "hand", "heart"];
