import "server-only";
import { formatDate, rupiah } from "@/lib/format";
import { INK, LINE, MINT, MUTED, RED, Sheet, TEAL, WHITE, embed, newPdf, wrap } from "@/lib/pdf/kit";
import type { Cell, Col, Report } from "./build";

// A report on A4: the figures first, then each table. Long tables run on over
// more pages with their headings repeated.
const M = 36, SIZE = 8.5, LEAD = 11, PAD = 5;
const plain = new Intl.NumberFormat("id-ID");

const show = (c: Cell, col: Col) =>
  c === null || c === "" ? "" : typeof c === "number" ? plain.format(c) : col.kind === "date" && /^\d{4}-/.test(c) ? formatDate(c) : c;

export async function reportPdf(r: Report, logo: Uint8Array | null): Promise<Uint8Array> {
  const kit = await newPdf(`${r.title} ${r.kos}${r.period ? `, ${r.period}` : ""}`, r.kos);
  const { doc, font, bold } = kit;
  const [W, H] = r.wide ? [842, 595] : [595, 842];
  const R = W - M, bottom = H - 44;
  const pages: Sheet[] = [];
  const add = () => {
    const s = new Sheet(doc.addPage([W, H]));
    s.box(0, 0, W, 6, TEAL);
    pages.push(s);
    return s;
  };

  let s = add();
  const img = await embed(doc, logo, 320);
  const left = img ? M + s.image(img, M, 26, 100, 42) + 12 : M;
  s.text(wrap(bold, r.title, 17, R - left - 150, 1)[0] ?? "", left, 44, { font: bold, size: 17 });
  s.text(wrap(font, [r.kos, r.period].filter(Boolean).join(", "), 10.5, R - left - 150, 1)[0] ?? "", left, 60, { font, size: 10.5, color: MUTED });
  s.text(`Dibuat ${formatDate(r.made)}`, R, 44, { font, size: 8.5, color: MUTED, align: "right" });
  s.text("Nominal dalam rupiah", R, 56, { font, size: 8.5, color: MUTED, align: "right" });

  let y = 84;
  const gap = 10, w = Math.min(230, (R - M - gap * (r.figures.length - 1)) / r.figures.length);
  r.figures.forEach(([label, value], i) => {
    const x = M + i * (w + gap);
    s.box(x, y, w, 46, MINT);
    s.text(label, x + 12, y + 17, { font, size: 8.5, color: MUTED });
    s.text(rupiah(value), x + 12, y + 35, { font: bold, size: 13, color: value < 0 ? RED : TEAL });
  });
  y += 72;

  for (const sec of r.sections) {
    const keep = sec.cols.map((c, i) => [c, i] as const).filter(([c]) => c.pdf !== false);
    const chars = keep.reduce((n, [c]) => n + c.width, 0);
    // Few columns stay narrow instead of stretching over the page.
    const width = Math.min(R - M, chars * 6.2);
    let at = M;
    const cols = keep.map(([col, i]) => {
      const cw = (col.width / chars) * width, right = col.kind === "money" || col.kind === "count";
      const c = { col, i, w: cw - PAD * 2, x: right ? at + cw - PAD : at + PAD, align: right ? ("right" as const) : ("left" as const) };
      at += cw;
      return c;
    });
    const heads = () => {
      const lines = cols.map((c) => wrap(bold, c.col.head, 8, c.w, 2));
      const h = Math.max(...lines.map((l) => l.length)) * 10 + 8;
      s.box(M, y, width, h, TEAL);
      cols.forEach((c, k) => lines[k].forEach((l, n) => s.text(l, c.x, y + 13 + n * 10, { font: bold, size: 8, color: WHITE, align: c.align })));
      y += h;
    };
    const line = (cells: Cell[], f = font, shade = false) => {
      const lines = cols.map((c) => wrap(f, show(cells[c.i], c.col), SIZE, c.w, 3));
      const h = Math.max(1, ...lines.map((l) => l.length)) * LEAD + 6;
      if (y + h > bottom) {
        s = add();
        y = 30;
        heads();
      }
      if (shade) s.box(M, y, width, h, MINT);
      cols.forEach((c, k) => {
        const v = cells[c.i];
        lines[k].forEach((l, n) => s.text(l, c.x, y + 12 + n * LEAD, { font: f, size: SIZE, color: typeof v === "number" && v < 0 ? RED : INK, align: c.align }));
      });
      y += h;
      s.rule(M, y, width, LINE, 0.5);
    };

    // A title never sits alone at the foot of a page.
    if (y + 70 > bottom) {
      s = add();
      y = 30;
    }
    s.text(sec.title, M, y, { font: bold, size: 11 });
    y += 9;
    if (!sec.rows.length) {
      y += 9;
      s.text(sec.empty, M, y, { font, size: 9, color: MUTED });
      y += 28;
      continue;
    }
    heads();
    sec.rows.forEach((row) => line(row));
    if (sec.total) line(sec.total, bold, true);
    y += 30;
  }

  if (r.note) {
    const note = wrap(font, r.note, 8.5, R - M);
    if (y + note.length * 11 > bottom) {
      s = add();
      y = 40;
    }
    note.forEach((l, i) => s.text(l, M, y + i * 11, { font, size: 8.5, color: MUTED }));
  }
  pages.forEach((p, i) => {
    p.text("Dibuat dengan Kozin", M, H - 20, { font, size: 7.5, color: MUTED });
    p.text(`Halaman ${i + 1} dari ${pages.length}`, R, H - 20, { font, size: 7.5, color: MUTED, align: "right" });
  });
  return doc.save();
}
