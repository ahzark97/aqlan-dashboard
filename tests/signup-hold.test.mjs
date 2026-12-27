// Open sign-up, then wait to be let in (migration 0072). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());
const D = "(now() at time zone 'Asia/Jakarta')::date";
const make = async (t, trial = true) => { await t.be(STRANGER); return t.one("select create_kos('Kontrakan Uji', 'Dewi Uji', $1)", [trial]); };
const TENANT = "insert into tenants (full_name, whatsapp) values ('Penyewa Uji', '6281200000001') returning id";

test("pendaftar baru bisa setup, tapi belum bisa menambah penghuni", () => as(db, STRANGER, async (t) => {
  await make(t);
  const plan = await t.one("select my_plan()");
  assert.equal(plan.waiting, true); assert.equal(plan.kozin, false); assert.equal(plan.can_write, true); assert.equal(plan.trial_until, null);
  await t.q("select save_rooms('[]', '[{\"floor\":1,\"code\":\"A1\"}]')");
  await t.q("update property_settings set property_address = 'Jalan Uji 1'");
  assert.equal(typeof (await t.one("select create_staff_invite('Sari', false)")), "string");
  await t.refused(TENANT, [], /row-level security/);
}));

test("hanya pemilik Kozin yang melihat antrean dan memberi izin; masa coba mulai saat itu", () => as(db, STRANGER, async (t) => {
  const kos = await make(t);
  await t.refused("select signup_queue()", [], /Tidak diizinkan/);
  await t.refused("select let_in($1)", [kos], /Tidak diizinkan/);
  await t.refused("select set_signup_hold(false)", [], /Tidak diizinkan/);
  await t.be(STAFF);
  await t.refused("select signup_queue()", [], /Tidak diizinkan/);
  await t.be(OWNER);
  const q = await t.one("select signup_queue()");
  assert.equal(q.hold, true); assert.equal(q.waiting.length, 1); assert.equal(q.waiting[0].name, "Kontrakan Uji"); assert.equal(q.waiting[0].ready, false);
  assert.equal((await t.one("select my_plan()")).kozin, true);
  await t.q("select let_in($1)", [kos]);
  assert.equal((await t.one("select signup_queue()")).waiting.length, 0);
  await t.be(STRANGER);
  assert.equal(await t.one(`select (my_plan() ->> 'trial_until')::date = ${D} + 14`), true);
  assert.equal((await t.one("select my_plan()")).waiting, false);
  await t.q(TENANT);
  await t.be("admin");
  assert.deepEqual((await t.q("select kind from private.notices where kind in ('signup', 'let_in') order by kind")).map((x) => x.kind), ["let_in", "signup"]);
}));

test("paket Free masuk tanpa masa coba; penahanan bisa dimatikan", () => as(db, STRANGER, async (t) => {
  const kos = await make(t, false);
  await t.be(OWNER);
  await t.q("select let_in($1)", [kos]);
  await t.be(STRANGER);
  assert.equal((await t.one("select my_plan()")).trial_until, null);
  assert.equal(await t.one("select can_write()"), true);
}));

test("tanpa penahanan, pendaftar langsung masuk seperti dulu", () => as(db, OWNER, async (t) => {
  await t.q("select set_signup_hold(false)");
  await make(t);
  assert.equal(await t.one(`select (my_plan() ->> 'trial_until')::date = ${D} + 14 and not (my_plan() ->> 'waiting')::boolean`), true);
}));

test("kos yang sudah ada tidak ikut menunggu", () => as(db, STAFF, async (t) => {
  assert.equal((await t.one("select my_plan()")).waiting, false);
  await t.q(TENANT);
}));
