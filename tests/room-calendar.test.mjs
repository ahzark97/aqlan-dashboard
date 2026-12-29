// The room calendar: bars, empty days and the edges of a month. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { createJiti } = createRequire(import.meta.url)("jiti");
const { viewOf, barsOf, filled, openEnd, freeToday, addDays } = await createJiti(import.meta.url).import("../src/lib/room-calendar.ts");
const stay = (from, until, kind = "lived") => ({ room: "1-1", kind, name: "Rina", from, until });

test("bulan pendek, panjang, dan kabisat", () => {
  assert.equal(viewOf("2026-02", false).days, 28); assert.equal(viewOf("2028-02", false).days, 29);
  assert.equal(viewOf("2026-12", false).until, "2027-01-01"); assert.equal(viewOf("2026-12", true).until, "2027-12-01");
  assert.equal(viewOf("2026-12", true).ticks.length, 12); assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("batang dipotong di tepi bulan dan tahu mana yang berlanjut", () => {
  const v = viewOf("2026-12", false);
  const [b] = barsOf([stay("2026-10-03", null)], v);
  assert.deepEqual([b.left, b.width, b.starts, b.ends], [0, 100, false, false]);
  const [c] = barsOf([stay("2026-12-11", "2026-12-21")], v);
  assert.ok(Math.abs(c.left - (10 / 31) * 100) < 1e-9 && Math.abs(c.width - (10 / 31) * 100) < 1e-9 && c.starts && c.ends);
  assert.equal(barsOf([stay("2026-10-03", "2026-12-01"), stay("2027-01-01", null)], v).length, 0);
});

test("penghuni berikutnya masuk di hari yang lama keluar: tidak tumpang tindih", () => {
  const [a, b] = barsOf([stay("2026-12-15", null, "booked"), stay("2026-11-01", "2026-12-15")], viewOf("2026-12", false));
  assert.equal(a.kind, "lived"); assert.ok(Math.abs(a.left + a.width - b.left) < 1e-9);
});

test("rencana keluar yang sudah lewat berarti masih tinggal", () => {
  assert.equal(openEnd("2026-12-01", "2026-12-29"), null); assert.equal(openEnd("2027-01-05", "2026-12-29"), "2027-01-05"); assert.equal(openEnd(null, "2026-12-29"), null);
});

test("hari kosong dihitung sampai hari ini; kamar yang ditutup tidak ikut", () => {
  const v = viewOf("2026-12", false), today = "2026-12-10";
  const rooms = [{ code: "1-1", stays: [stay("2026-10-01", null)] }, { code: "1-2", stays: [] }, { code: "1-3", stays: [stay("2026-01-01", null, "closed")] }];
  assert.deepEqual(filled(rooms, v, today), { share: 50, empty: 10 });
  assert.equal(filled([], v, today), null);
  assert.equal(freeToday([stay("2026-10-01", "2026-12-10")], today), true); assert.equal(freeToday([stay("2026-12-10", null)], today), false);
});
