"use client";

import { useEffect, useMemo, useState } from "react";
import type { Measure } from "@/lib/poster";

// Kozin's heading letters, by the name the page knows them by.
const family = () => getComputedStyle(document.documentElement).getPropertyValue("--font-rh-display").trim() || getComputedStyle(document.body).getPropertyValue("--font-rh-display").trim() || "sans-serif";

// How wide words are, remembered at size 100: it grows evenly with the size.
function measurer(font: string): Measure {
  const seen = new Map<string, number>();
  let ctx: CanvasRenderingContext2D | undefined; // made when first needed: there is no canvas on the server
  return (text, size, bold) => {
    const k = (bold ? "b" : "r") + text;
    let w = seen.get(k);
    if (w === undefined) { ctx ??= document.createElement("canvas").getContext("2d")!; ctx.font = `${bold ? 800 : 500} 100px ${font}`; seen.set(k, (w = ctx.measureText(text).width)); }
    return (w * size) / 100;
  };
}

// ---- the picture
async function asData(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = fail; r.readAsDataURL(blob); });
}
// A drawing turned into a picture can't use the page's letters, so they go in with it.
async function letters(font: string): Promise<string> {
  const want = font.split(",")[0].replace(/["']/g, "").trim();
  const out: string[] = [];
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const r of rules) {
      if (!(r instanceof CSSFontFaceRule) || r.style.getPropertyValue("font-family").replace(/["']/g, "") !== want) continue;
      const src = r.style.getPropertyValue("src").match(/url\(["']?([^"')]+)/)?.[1], range = r.style.getPropertyValue("unicode-range");
      if (!src || (range && !/U\+0(000)?-/i.test(range))) continue; // the usual Latin letters
      out.push(`@font-face{font-family:"${want}";font-weight:${r.style.getPropertyValue("font-weight") || "300 900"};src:url(${await asData(new URL(src, sheet.href ?? location.href).href)})}`);
    }
  }
  return out.join("");
}
// size: in dots; A4 at 300 dots an inch is 2480 by 3508.
export async function pictureOf(svg: SVGSVGElement, font: string, [w, h]: [number, number]): Promise<Blob> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("width", String(w)); copy.setAttribute("height", String(h));
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = await letters(font);
  copy.prepend(style);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    await img.decode().catch(() => {});
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
    const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    if (!png) throw new Error("no picture");
    return png;
  } finally { URL.revokeObjectURL(url); }
}
export function saveFile(file: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
export async function savePicture(svg: SVGSVGElement, font: string, wide: boolean, name: string) {
  saveFile(await pictureOf(svg, font, wide ? [3508, 2480] : [2480, 3508]), name);
}

// The letters, ready to be measured; null until they are loaded.
export function useLetters(): { font: string | null; measure: Measure } {
  const [font, setFont] = useState<string | null>(null);
  useEffect(() => {
    const f = family();
    Promise.all([document.fonts.load(`800 40px ${f}`), document.fonts.load(`500 40px ${f}`)]).finally(() => setFont(f));
  }, []);
  return { font, measure: useMemo(() => measurer(font ?? "sans-serif"), [font]) };
}

// What the printer gets: only this sheet, nothing else of the page.
export const printCss = (paper: string, width: string, height: string) =>
  `.poster-print{display:none}@media print{@page{size:${paper};margin:0}html,body{margin:0!important;padding:0!important;height:auto!important;background:#fff!important}body>*:not(.poster-print){display:none!important}.poster-print{display:block!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.poster-print svg.page{display:block;width:${width};height:${height}}}`;
