// Photos of a room before and after a stay (migration 0085). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());
const D = "(now() at time zone 'Asia/Jakarta')::date";
const ADD = "insert into room_photos (tenancy_id, moment, spot, path) values ($1, $2, $3, current_property_id() || '/foto.jpg')";

async function stay(t) {
  await t.q("update document_requirements set level = 'off'");
  const id = await t.one("insert into tenants (full_name, whatsapp) values ('Rina', '6281200000001') returning id");
  return t.one(`select start_tenancy($1, (select id from rooms where code = '1-1'), 'single', null, ${D} - 40, 1000000, null, 0::smallint, 0, true)`, [id]);
}

test("penjaga boleh memfoto dan mengulang, tapi setelah sehari hanya pemilik", () => as(db, OWNER, async (t) => {
  const id = await stay(t);
  await t.be(STAFF);
  await t.q(ADD, [id, "in", "Kamar mandi"]);
  await t.refused(ADD, [id, "in", "Kamar mandi"], /duplicate/);
  assert.equal((await t.q("update room_photos set path = path || 'x' returning id")).length, 1);
  await t.be("admin");
  await t.exec("alter table room_photos disable trigger a_stamp");
  await t.q("update room_photos set created_at = now() - interval '2 days'");
  await t.exec("alter table room_photos enable trigger a_stamp");
  await t.be(STAFF);
  assert.equal((await t.q("update room_photos set path = path || 'y' returning id")).length, 0);
  assert.equal((await t.q("delete from room_photos returning id")).length, 0);
  await t.be(OWNER);
  assert.equal((await t.q("delete from room_photos returning id")).length, 1);
}));

test("jam foto dari server, dan foto tidak bisa dipindah", () => as(db, OWNER, async (t) => {
  const id = await stay(t);
  await t.q("insert into room_photos (tenancy_id, moment, spot, path, created_at) values ($1, 'in', 'Kasur', current_property_id() || '/a.jpg', '2020-01-01')", [id]);
  assert.equal(await t.one("select created_at > now() - interval '1 minute' from room_photos"), true);
  await t.refused("update room_photos set moment = 'out'", [], /penghuni lain/);
  await t.refused("insert into room_photos (tenancy_id, moment, spot, path) values ($1, 'in', 'Lain', 'kos-lain/a.jpg')", [id], /check/);
}));

test("akun yang memfoto dihapus: tanggal fotonya tetap", () => as(db, OWNER, async (t) => {
  await t.q(ADD, [await stay(t), "in", "Kasur"]);
  await t.be("admin");
  await t.exec("alter table room_photos disable trigger a_stamp");
  await t.q("update room_photos set created_at = '2026-01-05 03:00+00'");
  await t.exec("alter table room_photos enable trigger a_stamp");
  await t.q("update room_photos set created_by = null, created_at = now()");
  assert.equal(await t.one("select created_by is null and created_at = '2026-01-05 03:00+00' from room_photos"), true);
}));

test("paling banyak 24 foto, dan orang luar tidak melihat apa pun", () => as(db, OWNER, async (t) => {
  const id = await stay(t);
  for (let i = 0; i < 24; i++) await t.q(ADD, [id, i % 2 ? "in" : "out", `Sudut ${i >> 1}`]);
  await t.refused(ADD, [id, "in", "Lebih"], /24 foto/);
  await t.be(STRANGER);
  assert.equal(await t.one("select count(*)::int from room_photos"), 0);
}));

test("batas peringatan tagihan: 0 sampai 200, hanya pemilik", () => as(db, OWNER, async (t) => {
  assert.equal(Number(await t.one("select bill_alert_percent from property_settings")), 25);
  await t.refused("update property_settings set bill_alert_percent = 201", [], /check/);
  await t.be(STAFF);
  assert.equal((await t.q("update property_settings set bill_alert_percent = 0 returning 1")).length, 0);
}));
