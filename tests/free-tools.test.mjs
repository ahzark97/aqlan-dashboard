// The free receipt and advert. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { createJiti } = createRequire(import.meta.url)("jiti");
const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/i, "$1").replace(/%20/g, " ");
const load = (p) => createJiti(import.meta.url, { alias: { "@": root + "src" } }).import(root + p);
const { amountText, dateText, receiptMessage, receiptNo, wordsText } = await load("src/lib/receipt.ts");
const { adTexts, HAS, X_MAX, xLength } = await load("src/lib/ad-text.ts");
const { GUIDES } = await load("src/lib/guides.ts");

test("kwitansi: jumlah dalam huruf, tanggal, dan nomornya", () => {
  assert.equal(wordsText(1_550_000), "Satu juta lima ratus lima puluh ribu rupiah");
  assert.equal(wordsText(0), "");
  assert.equal(amountText(1_550_000), "Rp1.550.000");
  assert.equal(dateText("2027-01-05"), "5 Januari 2027");
  assert.equal(dateText(""), "");
  assert.equal(receiptNo("2027-01-05", "2-1"), "KW-20270105-21");
  assert.match(receiptMessage({ from: "Rina", what: "Sewa Januari 2027", amount: 1_500_000, date: "2027-01-05" }), /Kak Rina.*Sewa Januari 2027.*Rp1\.500\.000.*5 Januari 2027/);
});

const full = { kos: "Kos Melati", place: "Tebet, Jakarta Selatan", near: "Stasiun Tebet", who: "Putri", price: 1_500_000, deposit: 500_000, empty: 2, has: ["AC", "WiFi"], more: "Listrik token", phone: "0812 3456 7890" };
test("iklan: tiap versi memuat yang diisi", () => {
  const all = Object.fromEntries(adTexts(full).map((x) => [x.id, x.text]));
  for (const k of ["situs", "facebook", "instagram"]) for (const s of ["Stasiun Tebet", "Rp1.500.000", "AC", "0812 3456 7890"]) assert.ok(all[k].includes(s), `${k}: ${s}`);
  assert.match(all.whatsapp, /Kos Melati, Tebet 🏠\nKos putri · 1,5 juta\/bulan · AC, WiFi/);
  assert.match(all.instagram, /#kosttebet #kostjakartaselatan$/);
});
test("iklan: yang kosong tidak ditulis, juga tidak setengah kalimat", () => {
  for (const { id, text } of adTexts({ ...full, kos: "", place: "", near: "", price: 0, deposit: 0, empty: 0, has: [], more: "", phone: "" })) {
    assert.doesNotMatch(text, /undefined|null|NaN|Rp0|Dekat|Fasilitas:|0 kamar|false|\n\n\n| {2}/, id);
    assert.ok(text.length > 40, id);
  }
});
test("setiap fasilitas yang dipilih muncul di semua versi, atau disebut tidak muat", () => {
  for (const h of HAS) for (const x of adTexts({ ...full, has: [h.id] })) assert.ok(x.text.includes(h.id), `${x.id}: ${h.id}`);
  for (const x of adTexts({ ...full, has: HAS.map((h) => h.id) })) {
    for (const h of HAS) assert.ok(x.text.includes(h.id) || x.left?.includes(h.id), `${x.id}: ${h.id}`);
    if (x.id !== "threads") assert.equal(x.left, undefined);
  }
});
test("Threads dan X: selalu muat 280, yang penting tetap ada", () => {
  const of = (a) => adTexts(a).find((x) => x.id === "threads").text;
  assert.match(of(full), /kos putri di Tebet\? Kos Melati masih ada 2 kamar 🏠[\s\S]*Stasiun Tebet[\s\S]*1,5 juta\/bulan[\s\S]*WA 0812 3456 7890[\s\S]*#kosttebet$/);
  const long = of({ ...full, kos: "K".repeat(50), place: "P".repeat(60), near: "N".repeat(60), who: "Putri dan pasutri", has: ["Kamar mandi dalam", "Meja dan kursi", "Dapur bersama", "Kulkas bersama"], phone: "0".repeat(20) });
  assert.ok(xLength(long) <= X_MAX, String(xLength(long)));
  assert.match(long, /1,5 juta\/bulan[\s\S]*WA 0{20}/);
  assert.equal(xLength("a🏠"), 3);
});
test("fasilitas dari daftar barang kos", () => {
  const found = (n) => HAS.filter((h) => h.match.test(n)).map((h) => h.id);
  assert.deepEqual(found("AC"), ["AC"]);
  assert.deepEqual(found("Kasur rebonit"), ["Kasur"]);
  assert.deepEqual(found("Bantal"), []);
});
test("semua alat gratis terbuka tanpa login", async () => {
  const { readFileSync } = await import("node:fs");
  const proxy = readFileSync(root + "src/lib/supabase/proxy.ts", "utf8");
  for (const g of GUIDES) assert.ok(proxy.includes(`"${g.href}"`), g.href);
});
