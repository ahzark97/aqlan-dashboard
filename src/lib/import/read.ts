// Turns a file from Excel or Google Sheets, or pasted cells, into plain rows.
// Runs on the owner's own device: nothing is sent before they confirm.
// Tested in tests/import.test.mjs.
import { strFromU8, unzipSync } from "fflate";

export type Sheet = { name: string; rows: string[][] };
export const MAX_FILE = 5 * 1024 * 1024;
const MAX_ROWS = 2000, MAX_COLS = 60, MAX_PART = 40 * 1024 * 1024;

export class ReadError extends Error {
  constructor(public why: "old-xls" | "not-table" | "locked" | "too-big") { super(why); }
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, k: string) => {
  if (k[0] !== "#") return NAMED[k] ?? all;
  const n = k[1].toLowerCase() === "x" ? parseInt(k.slice(2), 16) : Number(k.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
});
// The words of a cell, without how they are pronounced (<rPh>, Japanese files).
const words = (xml: string) => [...xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, "").matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => plain(m[1])).join("");
const attr = (tag: string, name: string) => plain(tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? "");
const column = (ref: string) => [...ref.replace(/[^A-Z]/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export function readXlsx(data: Uint8Array): Sheet[] {
  let parts: Record<string, Uint8Array>;
  try {
    parts = unzipSync(data, { filter: (f) => {
      if (!/^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/i.test(f.name)) return false;
      if (f.originalSize > MAX_PART) throw new ReadError("too-big");
      return true;
    } });
  } catch (e) {
    throw e instanceof ReadError ? e : new ReadError("not-table");
  }
  const part = (name: string) => { const k = Object.keys(parts).find((p) => p.toLowerCase() === name.toLowerCase()); return k ? strFromU8(parts[k]) : ""; };
  const book = part("xl/workbook.xml");
  if (!book) throw new ReadError("not-table");
  const shared = [...part("xl/sharedStrings.xml").matchAll(/<(?:\w+:)?si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].map((m) => words(m[1] ?? ""));
  const where = new Map([...part("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s[^>]*>/g)].map((m) => [attr(m[0], "Id"), attr(m[0], "Target")]));
  const late = /date1904="(1|true)"/.test(book) ? 1462 : 0; // old Mac files count days from 1904

  return [...book.matchAll(/<(?:\w+:)?sheet\s[^>]*>/g)].filter((m) => !/state="(hidden|veryHidden)"/.test(m[0])).map((m) => {
    const target = (where.get(attr(m[0], "r:id")) ?? "").replace(/^\/?(xl\/)?/, "xl/");
    const rows: string[][] = [];
    for (const row of part(target).matchAll(/<(?:\w+:)?row(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
      const at = Number(attr(row[1] ?? "", "r")) - 1, y = at >= 0 ? at : rows.length;
      if (y >= MAX_ROWS) break;
      const cells: string[] = [];
      for (const c of (row[2] ?? "").matchAll(/<(?:\w+:)?c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const tag = c[1] ?? "", inside = c[2] ?? "", ref = attr(tag, "r"), x = ref ? column(ref) : cells.length;
        if (x < 0 || x >= MAX_COLS) continue;
        const kind = attr(tag, "t"), v = plain(inside.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1] ?? "");
        cells[x] = (kind === "s" ? shared[Number(v)] ?? "" : kind === "inlineStr" ? words(inside) : kind === "e" ? "" : kind === "" || kind === "n" ? (v === "" ? "" : String(Number(v) + (late && Number(v) > 20000 && Number(v) < 80000 ? late : 0))) : v).trim();
      }
      rows[y] = Array.from(cells, (c) => c ?? "");
    }
    return { name: attr(m[0], "name"), rows: Array.from(rows, (r) => r ?? []) };
  });
}

// CSV with comma, semicolon or tab (Excel in Indonesia writes semicolons), and
// cells pasted from a sheet, which come with tabs.
export function readText(text: string): Sheet[] {
  const src = text.replace(/^\uFEFF/, "").replace(/^sep=.\r?\n/i, "").replace(/\r\n?/g, "\n");
  const head = src.split("\n").slice(0, 5).join("\n").replace(/"[^"]*"/g, "");
  const count = (c: string) => head.split(c).length;
  const by = ["\t", ";", ","].reduce((a, b) => (count(b) > count(a) ? b : a));
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const next = () => { if (row.length < MAX_COLS) row.push(cell.trim()); cell = ""; };
  for (let i = 0; i < src.length && rows.length < MAX_ROWS; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += c; i++; }
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === by) next();
    else if (c === "\n") { next(); rows.push(row); row = []; }
    else cell += c;
  }
  if (cell || row.length) { next(); rows.push(row); }
  return [{ name: "", rows }];
}

export function readFile(data: Uint8Array): Sheet[] {
  if (data.length > MAX_FILE) throw new ReadError("too-big");
  if (data[0] === 0x50 && data[1] === 0x4b) return readXlsx(data);
  // D0 CF: Excel before 2007, or a newer file with a password
  if (data[0] === 0xd0 && data[1] === 0xcf) throw new ReadError(strFromU8(data, true).includes("E\0n\0c\0r\0y\0p\0t") ? "locked" : "old-xls");
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(data); } catch { text = new TextDecoder("windows-1252").decode(data); }
  if (text.includes("\0") || text.startsWith("%PDF")) throw new ReadError("not-table");
  return readText(text);
}
