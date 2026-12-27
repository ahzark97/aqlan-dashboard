import "server-only";
import { contractParts, signedWhen, type Contract } from "@/lib/contract";
import { INK, LINE, MUTED, Sheet, TEAL, embed, newPdf, wrap } from "./kit";

// The contract on A4: the text both sides saw, the house rules, both
// signatures. Made from the frozen copy each time, never stored.
const W = 595, H = 842, M = 56, R = W - M, BOTTOM = H - 50;

export async function contractPdf(c: Contract, logo: Uint8Array | null): Promise<Uint8Array> {
  const kit = await newPdf(`Kontrak kamar ${c.room}, ${c.tenant}`, c.kos);
  const sheets: Sheet[] = [];
  const page = () => {
    const s = new Sheet(kit.doc.addPage([W, H]));
    s.box(0, 0, W, 6, TEAL);
    sheets.push(s);
    return s;
  };
  let s = page();
  const mark = await embed(kit.doc, logo, 320);
  const left = mark ? M + s.image(mark, M, 30, 92, 40) + 12 : M;
  s.text(wrap(kit.bold, c.kos, 14, R - left - 130, 1)[0] ?? "", left, 55, { font: kit.bold, size: 14 });
  s.text(`Kamar ${c.room}`, R, 55, { font: kit.font, size: 10, color: MUTED, align: "right" });
  s.rule(M, 82, R - M);
  let y = 108;
  const room = (h: number) => {
    if (y + h > BOTTOM) { s = page(); y = 56; }
  };
  const write = (text: string) => {
    for (const p of contractParts(text)) {
      if (!p.text) { y += 6; continue; }
      const font = p.head ? kit.bold : kit.font, size = p.head === "title" ? 13 : 10.5, step = p.head === "title" ? 20 : 15;
      const lines = wrap(font, p.text, size, R - M);
      room(p.head ? step + 30 : step); // a heading stays with its text
      for (const l of lines) { room(step); s.text(l, M, y, { font, size, color: INK }); y += step; }
      y += p.head ? 1 : 3;
    }
  };
  write(c.body);
  if (c.rules.trim()) {
    y += 12;
    room(60);
    s.rule(M, y - 8, R - M);
    y += 10;
    write("PERATURAN PROPERTI\n" + c.rules);
  }

  room(130); // both signatures stay together
  y += 22;
  const half = (R - M - 40) / 2;
  const sides: [string, string, string | null, string][] = [
    ["Pemilik", c.owner, c.owner_signature, signedWhen(c.sent_at)],
    ["Penghuni", c.signed_name ?? c.tenant, c.tenant_signature, c.signed_at ? signedWhen(c.signed_at) : "Belum ditandatangani"],
  ];
  for (const [i, [role, name, png, when]] of sides.entries()) {
    const x = M + i * (half + 40);
    s.text(role, x, y, { font: kit.font, size: 9.5, color: MUTED });
    const img = await embed(kit.doc, png ? new Uint8Array(Buffer.from(png, "base64")) : null, 600);
    if (img) s.image(img, x, y + 8, 150, 60);
    s.rule(x, y + 74, half, LINE);
    s.text(wrap(kit.bold, name, 10.5, half, 1)[0] ?? "", x, y + 89, { font: kit.bold, size: 10.5 });
    s.text(when, x, y + 103, { font: kit.font, size: 9, color: MUTED });
  }
  for (const [i, sheet] of sheets.entries()) {
    sheet.madeWith(kit.font, M, H - 28);
    sheet.text(`Sidik dokumen ${c.fingerprint.slice(0, 16)} · ${i + 1}/${sheets.length}`, R, H - 28, { font: kit.font, size: 7.5, color: MUTED, align: "right" });
  }
  return kit.doc.save();
}

export const contractFile = (c: Pick<Contract, "room">, bytes: Uint8Array, stamped = false) =>
  new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Kontrak kamar ${c.room.replace(/[^A-Za-z0-9-]/g, "")}${stamped ? " bermeterai" : ""}.pdf"`,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });
