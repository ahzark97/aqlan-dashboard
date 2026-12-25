import "server-only";
import { LineCapStyle, PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import sharp from "sharp";

// Small helpers around pdf-lib. y runs from the top of the page here, in
// points (72 per inch), which is easier to lay out than pdf-lib's own.
// The built-in Helvetica keeps each file to a few KB, quick over WhatsApp.

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
export const INK = hex("#1c2b2a");
export const MUTED = hex("#5d6b69");
export const TEAL = hex("#0e6b62");
export const MINT = hex("#e8f4f1");
export const GOLD = hex("#a8700a");
export const RED = hex("#b3261e");
export const LINE = hex("#d9e0de");
export const WHITE = rgb(1, 1, 1);
type Color = typeof INK;

export type Kit = { doc: PDFDocument; font: PDFFont; bold: PDFFont };

export async function newPdf(title: string, author: string): Promise<Kit> {
  const doc = await PDFDocument.create();
  doc.setTitle(title, { showInWindowTitleBar: true });
  doc.setAuthor(author);
  doc.setCreator("Kozin");
  doc.setProducer("Kozin");
  doc.setLanguage("id");
  return { doc, font: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
}

// Helvetica knows Western letters only: simplify the rest (ş -> s) and drop
// what is left (emoji), instead of failing on one odd character in a name.
export function clean(font: PDFFont, text: string): string {
  const known = new Set(font.getCharacterSet());
  const ok = (c: string) => known.has(c.codePointAt(0)!);
  return [...text.replace(/[\s\u202f]+/g, " ")]
    .map((c) => (ok(c) ? c : [...c.normalize("NFKD")].filter(ok).join("")))
    .join("")
    .replace(/ {2,}/g, " ")
    .trim();
}

// Splits text over lines no wider than width; a very long word is cut.
export function wrap(font: PDFFont, raw: string, size: number, width: number, max = 99): string[] {
  const wide = (s: string) => font.widthOfTextAtSize(s, size) > width;
  const lines: string[] = [];
  let line = "";
  for (let word of clean(font, raw).split(" ")) {
    if (!wide(line ? `${line} ${word}` : word)) {
      line = line ? `${line} ${word}` : word;
      continue;
    }
    if (line) lines.push(line);
    while (wide(word) && word.length > 1) {
      let n = word.length - 1;
      while (n > 1 && wide(word.slice(0, n))) n--;
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    line = word;
  }
  if (line) lines.push(line);
  if (lines.length <= max) return lines;
  let last = lines[max - 1];
  while (last && wide(last + "…")) last = last.slice(0, -1);
  return [...lines.slice(0, max - 1), last.trimEnd() + "…"];
}

export class Sheet {
  readonly w: number;
  readonly h: number;
  constructor(readonly page: PDFPage) {
    ({ width: this.w, height: this.h } = page.getSize());
  }
  // y is the text's baseline. align "right" ends the text at x.
  text(raw: string, x: number, y: number, o: { font: PDFFont; size: number; color?: Color; align?: "left" | "right" | "center" }) {
    const s = clean(o.font, raw);
    if (!s) return;
    // Letter by letter: drawText leaves out the kerning that the library
    // counts in a whole word, which pushed "KWITANSI" past the margin.
    const w = o.align ? [...s].reduce((n, c) => n + o.font.widthOfTextAtSize(c, o.size), 0) : 0;
    this.page.drawText(s, { x: o.align === "right" ? x - w : o.align === "center" ? x - w / 2 : x, y: this.h - y, size: o.size, font: o.font, color: o.color ?? INK });
  }
  box(x: number, y: number, w: number, h: number, color: Color) {
    this.page.drawRectangle({ x, y: this.h - y - h, width: w, height: h, color });
  }
  rule(x: number, y: number, w: number, color: Color = LINE, thickness = 0.75) {
    this.page.drawLine({ start: { x, y: this.h - y }, end: { x: x + w, y: this.h - y }, thickness, color });
  }
  // "Made with Kozin" with the K logo (same shapes as components/logo.tsx),
  // at the foot of every PDF.
  madeWith(font: PDFFont, x: number, y: number) {
    const side = 11, at = { x, y: this.h - y + 8.5, scale: side / 100 };
    const cream = hex("#f6f0e5");
    this.page.drawSvgPath("M24 0 H76 Q100 0 100 24 V76 Q100 100 76 100 H24 Q0 100 0 76 V24 Q0 0 24 0 Z", { ...at, color: hex("#0e4b50") });
    this.page.drawSvgPath("M26 20 H41 Q47 20 47 26 V74 Q47 80 41 80 H26 Q20 80 20 74 V26 Q20 20 26 20 Z", { ...at, color: cream });
    this.page.drawSvgPath("M27 80 V62 Q27 55.5 33.5 55.5 Q40 55.5 40 62 V80 Z", { ...at, color: hex("#c8923a") });
    this.page.drawSvgPath("M74 26 L54 50 M54 50 L74 74", { ...at, borderColor: cream, borderWidth: 12, borderLineCap: LineCapStyle.Round });
    this.text("Dibuat dengan Kozin", x + side + 4, y, { font, size: 7.5, color: MUTED });
  }
  // Fits the picture inside the box; returns the width it took.
  image(img: PDFImage, x: number, y: number, maxW: number, maxH: number, centre = false): number {
    const { width, height } = img.scaleToFit(maxW, maxH);
    this.page.drawImage(img, { x: centre ? x + (maxW - width) / 2 : x, y: this.h - y - height, width, height });
    return width;
  }
}

// A picture from storage, made small. Null when it can't be read: a receipt
// without a logo is better than no receipt.
export async function embed(doc: PDFDocument, bytes: Uint8Array | null, side: number): Promise<PDFImage | null> {
  if (!bytes) return null;
  try {
    const png = await sharp(bytes).rotate().resize({ width: side, height: side, fit: "inside", withoutEnlargement: true }).png().toBuffer();
    return await doc.embedPng(png);
  } catch (e) {
    console.error("pdf: picture skipped", e instanceof Error ? e.message : e);
    return null;
  }
}
