// Which part of the room an item is listed under, and which items the owner
// made up themselves. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { createJiti } = createRequire(import.meta.url)("jiti");
const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/i, "$1").replace(/%20/g, " ");
const { COMMON_ITEMS, groupOf, isOwnItem } = await createJiti(import.meta.url, { alias: { "@": root + "src" } }).import("../src/lib/facilities.ts");

test("barang masuk ke kategori yang benar", () => {
  for (const [name, group] of [
    ["Gorden", "Jendela dan pintu"], ["Kunci pintu", "Jendela dan pintu"], ["Kunci pagar", "Jendela dan pintu"], ["Pagar", "Perlengkapan"], ["Alat pemadam api", "Perlengkapan"], ["APAR", "Perlengkapan"], ["Gantungan handuk", "Kamar mandi"], ["Jemuran handuk", "Kamar mandi"], ["Ember", "Kamar mandi"], ["Gayung", "Kamar mandi"],
    ["Rak tempat sabun", "Kamar mandi"], ["Kipas angin", "Listrik dan AC"], ["AC", "Listrik dan AC"], ["Kunci safe", "Tempat tidur dan lemari"], ["Lemari (dengan safe)", "Tempat tidur dan lemari"],
    ["Kasur", "Tempat tidur dan lemari"], ["Meja", "Meja dan kursi"], ["bean bag", "Meja dan kursi"], ["Toren air", "Dapur, cuci dan air"], ["Ruang jemur", "Perlengkapan"], ["Tempat sampah", "Perlengkapan"], ["hgfhgfhg", "Lainnya"],
  ]) assert.equal(groupOf(name).id, group, name);
  assert.deepEqual(COMMON_ITEMS.filter((c) => groupOf(c.name).id === "Lainnya").map((c) => c.name), [], "barang bawaan tanpa kategori");
});

test("hanya barang buatan pemilik yang hilang dari pilihan", () => {
  assert.equal(isOwnItem({ name: "bean bag", sort_order: 900 }), true);
  assert.equal(isOwnItem({ name: "Kipas angin", sort_order: 900 }), false);
  assert.equal(isOwnItem({ name: "Lemari (dengan safe)", sort_order: 15 }), false);
});
