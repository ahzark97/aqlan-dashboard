// When a building bill is called unusual. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { createJiti } = createRequire(import.meta.url)("jiti");
const { watchBill } = await createJiti(import.meta.url).import("../src/lib/bill-watch.ts");

const past = (amounts, rooms = 8) => amounts.map((amount, i) => ({ month: `2026-0${i + 1}-01`, amount, rooms: Array.isArray(rooms) ? rooms[i] : rooms }));
const pln = (amount, rooms = 8) => ({ amount, category: "listrik_gedung", every: 1, rooms });

test("35% di atas biasanya memberi peringatan", () => {
  const w = watchBill(pln(1_350_000), past([1_000_000, 1_000_000, 1_000_000]), 25);
  assert.equal(w.kind, "high"); assert.equal(w.percent, 35); assert.equal(w.usual, 1_000_000); assert.equal(w.bars.length, 4);
});

test("di bawah batas, tanpa nominal, atau dimatikan: diam", () => {
  assert.equal(watchBill(pln(1_240_000), past([1e6, 1e6, 1e6]), 25), null);
  assert.equal(watchBill(pln(null), past([1e6, 1e6, 1e6]), 25), null);
  assert.equal(watchBill(pln(9e6), past([1e6, 1e6, 1e6]), 0), null);
});

test("perlu tiga tagihan sebelumnya; tagihan tahunan cukup satu", () => {
  assert.equal(watchBill(pln(9e6), past([1e6, 1e6]), 25), null);
  assert.equal(watchBill({ ...pln(9e6), every: 12, category: "lainnya" }, past([1e6]), 25).kind, "high");
});

test("satu bulan aneh tidak mengubah yang biasa", () => {
  assert.equal(watchBill(pln(1_300_000), past([1e6, 1e6, 5e6, 1e6, 1e6]), 25).usual, 1e6);
});

test("penghuni bertambah: listrik yang ikut naik itu wajar", () => {
  const w = watchBill(pln(2_000_000, 10), past([1e6, 1e6, 1e6], 5), 25);
  assert.deepEqual([w.kind, w.percent, w.was, w.now], ["fair", 100, 5, 10]);
  // naik jauh lebih banyak daripada penghuninya
  assert.equal(watchBill(pln(3_000_000, 10), past([1e6, 1e6, 1e6], 5), 25).kind, "high");
  // kamar terisi sama saja
  assert.equal(watchBill(pln(2_000_000, 5), past([1e6, 1e6, 1e6], 5), 25).kind, "high");
});

test("internet tidak ikut jumlah penghuni", () => {
  assert.equal(watchBill({ amount: 600_000, category: "internet", every: 1, rooms: 100 }, past([3e5, 3e5, 3e5], 5), 25).kind, "high");
});

test("tetap benar untuk kos besar dan kos yang baru terisi", () => {
  assert.equal(watchBill(pln(52e6, 260), past([4e7, 4e7, 4e7], 200), 25).kind, "fair");
  assert.equal(watchBill(pln(5e5, 1), past([1e5, 1e5, 1e5], 0), 25).kind, "high");
});
