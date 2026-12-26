// The waitlist (migration 0064): only the site can add, only Kozin's own
// owners can read. Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => {
  db = await openDb();
  await db.query("insert into private.app_secrets values ('alert', encode(sha256(convert_to('uji', 'UTF8')), 'hex'))");
});
after(() => db.close());
const JOIN = "select waitlist_join('uji', $1, $2, $3, $4, $5)";

test("satu baris per email, data terbaru menang", () => as(db, null, async (t) => {
  await t.q(JOIN, ["Rina@Example.test", "Rina", "6281200000101", "", "11-30"]);
  await t.q(JOIN, ["rina@example.test ", "Rina C", null, "Kos Melati", ""]);
  await t.refused("select waitlist_join('salah', 'a@b.test', 'A')", [], /Not allowed/);
  await t.refused(JOIN, ["b@example.test", "B", "123", "", ""], /whatsapp/);
  await t.be("admin");
  assert.deepEqual((await t.q("select email, name, whatsapp, kos, room_band from waitlist")).map((r) => ({ ...r })),
    [{ email: "rina@example.test", name: "Rina C", whatsapp: "6281200000101", kos: "Kos Melati", room_band: "11-30" }]);
}));

test("hanya pemilik Kozin yang bisa membaca", () => as(db, null, async (t) => {
  await t.q(JOIN, ["a@example.test", "A", null, "", ""]);
  await t.refused("select * from waitlist", [], /permission denied/);
  const n = () => t.one("select count(*)::int from waitlist");
  await t.be(OWNER);
  assert.equal(await n(), 1);
  await t.refused("insert into waitlist (email, name) values ('c@example.test', 'C')", [], /permission denied/);
  await t.be(STAFF);
  assert.equal(await n(), 0);
  await t.be(STRANGER); // no kos yet
  assert.equal(await n(), 0);
  await t.q("select create_kos('Kos Lain', 'Pemilik Lain', true)"); // an owner, of another kos
  assert.equal(await n(), 0);
}));
