"use client";

import { Image as ImageIcon } from "lucide-react";
import { SendFile } from "@/components/send-file";
import { useT } from "@/components/lang-provider";

// A chart as a PNG, to save or send. Drawn here from the same numbers as the
// chart on the page, always on a light background, so it reads the same in
// dark mode, in a WhatsApp chat and on paper.
export type Bar = { from: number; to: number; color: string }; // 0 to 1, left to right
export type Picture = {
  file: string;
  title: string;
  sub: string;
  legend?: { label: string; color: string }[];
  ticks?: { at: number; label: string }[];
  rows: { label: string; bars: Bar[][]; right: string[] }[]; // bars: one list per line
  note?: string;
};

const INK = "#1c2b2a", SOFT = "#5d6b69", TRACK = "#eeece6", W = 1080, PAD = 56, SCALE = 2;

async function draw(p: Picture, made: string): Promise<File> {
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  const f = (size: number, weight = 400) => `${weight} ${size}px ${font}`;
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(f(24, w)))).catch(() => {});
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d")!;
  const measure = (s: string, font: string) => ((c.font = font), c.measureText(s).width);
  const wrap = (s: string, font: string, width: number) => {
    const lines: string[] = [];
    for (const word of s.split(" ")) {
      const next = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
      if (lines.length && measure(next, font) <= width) lines[lines.length - 1] = next;
      else lines.push(word);
    }
    return lines;
  };
  const cut = (s: string, font: string, width: number) => {
    let out = s;
    while (out.length > 1 && measure(out === s ? s : out + "…", font) > width) out = out.slice(0, -1).trimEnd();
    return out === s ? s : out + "…";
  };

  const labelW = Math.min(300, Math.max(...p.rows.map((r) => measure(r.label, f(24, 600))), 0)) + 24;
  const rightW = Math.max(...p.rows.flatMap((r) => r.right.map((s, i) => measure(s, f(i ? 20 : 24, i ? 400 : 600)))), 0) + 28;
  const x0 = PAD + labelW, x1 = W - PAD - rightW;
  const title = wrap(p.title, f(40, 700), W - PAD * 2), sub = wrap(p.sub, f(24), W - PAD * 2), note = p.note ? wrap(p.note, f(20), W - PAD * 2) : [];
  const legend = p.legend ?? [];
  const high = p.rows.map((r) => Math.max(26 + r.bars.length * 22, 20 + r.right.length * 28));
  const top = PAD + title.length * 48 + sub.length * 32 + 20 + (legend.length ? 48 : 0) + (p.ticks ? 34 : 0);
  const H = top + high.reduce((s, h) => s + h, 0) + 24 + note.length * 28 + 72;
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  c.scale(SCALE, SCALE);
  const text = (s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left") => {
    c.font = font;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(s, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number | number[], color: string) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = color;
    c.fill();
  };

  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, W, H);
  c.fillStyle = "#0e6b62";
  c.fillRect(0, 0, W, 10);
  let y = PAD + 22;
  for (const l of title) { text(l, PAD, y, f(40, 700), INK); y += 48; }
  for (const l of sub) { text(l, PAD, y - 4, f(24), SOFT); y += 32; }
  y += 14;
  if (legend.length) {
    let x = PAD;
    for (const l of legend) {
      box(x, y - 9, 18, 18, 4, l.color);
      text(l.label, x + 28, y, f(22), INK);
      x += 28 + measure(l.label, f(22)) + 32;
    }
  }

  y = top;
  const w = x1 - x0;
  if (p.ticks) for (const t of p.ticks) {
    text(t.label, x0 + t.at * w, y - 16, f(18), SOFT);
    c.fillStyle = TRACK;
    c.fillRect(x0 + t.at * w - 1, y - 2, 1, high.reduce((s, h) => s + h, 0));
  }
  p.rows.forEach((r, i) => {
    const mid = y + high[i] / 2;
    text(cut(r.label, f(24, 600), labelW - 20), PAD, mid, f(24, 600), INK);
    r.bars.forEach((line, n) => {
      const by = mid - (r.bars.length * 22) / 2 + n * 22 + 2;
      if (line.length !== 1 || r.bars.length === 1) box(x0, by, w, 18, 4, TRACK);
      for (const b of line) if (b.to > b.from) box(x0 + b.from * w, by, Math.max(3, (b.to - b.from) * w), 18, line.length > 1 ? 2 : [0, 4, 4, 0], b.color);
    });
    r.right.forEach((s, n) => text(s, W - PAD, mid - ((r.right.length - 1) * 28) / 2 + n * 28, f(n ? 20 : 24, n ? 400 : 600), n ? SOFT : INK, "right"));
    y += high[i];
  });
  y += 28;
  for (const l of note) { text(l, PAD, y, f(20), SOFT); y += 28; }
  text(made, PAD, H - 36, f(18), SOFT);

  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
  return new File([blob], `${p.file}.png`, { type: "image/png" });
}

export function SavePicture({ picture }: { picture: Picture }) {
  const t = useT();
  return (
    <SendFile
      make={() => draw(picture, t("Dibuat dengan Kozin", "Made with Kozin"))}
      icon={ImageIcon}
      label={t("Simpan gambar", "Save picture")}
      className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-semibold"
    />
  );
}
