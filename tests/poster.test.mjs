// Posters: colours that can be read, and text that fits. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { createJiti } = createRequire(import.meta.url)("jiti");
const P = await createJiti(import.meta.url).import("../src/lib/poster.ts");
const measure = (t, size, bold) => t.length * size * (bold ? 0.58 : 0.52); // letters of one width

test("setiap contoh poster punya ikon yang ada dan warna yang terbaca", () => {
  for (const { id, start } of P.TEMPLATES) {
    for (const r of start.rules) assert.ok(P.ICONS.includes(r.icon), id);
    assert.ok(P.contrast(P.readable(start.colors.accent, start.colors.main), start.colors.main) >= 3, id);
  }
  for (const { name, colors } of P.PALETTES) assert.ok(P.contrast(colors.main, colors.paper) >= 5.5, name[0]);
});

test("warna pilihan yang tidak terbaca diganti", () => {
  assert.equal(P.readable("#0e4b51", "#0e4b50"), "#ffffff"); assert.equal(P.readable("#fffff0", "#ffffff"), "#141414"); assert.equal(P.readable("#111111", "#ffffff"), "#111111");
});

test("teks panjang mengecil sampai muat, kata panjang tidak keluar", () => {
  const a = P.fitText("Pakai air dengan cermat, jangan boros", { width: 700, size: 80, least: 30, most: 2 }, measure);
  assert.ok(a.lines.length <= 2 && a.lines.every((l) => measure(l, a.size, true) <= 700)); assert.equal(a.lines.join(" "), "Pakai air dengan cermat, jangan boros");
  const b = P.fitText("DISEWAKANSEKARANG", { width: 500, size: 300, least: 20, most: 1 }, measure); assert.ok(measure(b.lines[0], b.size, true) <= 500);
});

test("tata tertib: nomor, judul tebal, dan tidak ada kata yang hilang", () => {
  const body = "1. Kunci. Setiap penghuni menerima 3 kunci.\n\n2. Token listrik. Isi sebelum habis.\nTerima kasih";
  const p = P.paragraphs(body);
  assert.deepEqual(p.map((x) => x.number), ["1.", "2.", ""]); assert.deepEqual(p[1].words.filter((w) => w.bold).map((w) => w.text), ["Token", "listrik."]);
  const f = P.fitBody(body, { width: 900, height: 900, size: 46, least: 26, indent: 1.8 }, measure); assert.equal(f.fits, true);
  assert.equal(f.paras.flatMap((x) => x.lines.flat()).length, p.flatMap((x) => x.words).length);
  assert.equal(P.fitBody("kata ".repeat(5000), { width: 900, height: 900, size: 46, least: 26, indent: 1.8 }, measure).fits, false);
});

test("QR WiFi aman untuk tanda baca", () => {
  assert.equal(P.wifiCode("Kos;Melati", 'a:b"c'), 'WIFI:T:WPA;S:Kos\\;Melati;P:a\\:b\\"c;;'); assert.equal(P.wifiCode("Kos", ""), "WIFI:T:nopass;S:Kos;;");
});

test("poster tersimpan yang rusak tidak merusak halaman", () => {
  const start = P.TEMPLATES[0].start;
  assert.deepEqual(P.restore("x", start), start); assert.deepEqual(P.restore({ rules: [{ icon: "apa" }], colors: { main: "merah" }, icon: 5 }, start), { ...start, rules: [] });
  assert.equal(P.restore({ password: "rahasia" }, start).password, "");
});
