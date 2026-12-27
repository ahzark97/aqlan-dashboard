// Booking a room before it is empty, and vehicles with parking rules (0065).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());

const D = "(now() at time zone 'Asia/Jakarta')::date";
const tenant = async (t, name) => {
  const id = await t.one("insert into tenants (full_name, whatsapp) values ($1, '6281200000000') returning id", [name]);
  await t.q("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', $2, $3, now())", [id, `uji/${id}.jpg`, OWNER]);
  return id;
};
const stay = (t, who, room, days) => t.one(`select start_tenancy($1, $2, 'single', null, ${D} + ${days}, 1000000, null, 0::smallint, 500000, false)`, [who, room]);
const START = `select start_tenancy($1, $2, 'single', null, ${D} + $3::int, 1000000, null, 0::smallint, 500000, false)`;
const newRoom = (t) => t.one("insert into rooms (code, floor) values ('9-1', 9) returning id");

test("pesan sebelum kosong: butuh rencana keluar, mulai dari hari itu, satu pesanan per kamar", () =>
  as(db, OWNER, async (t) => {
    const room = await newRoom(t);
    const a = await stay(t, await tenant(t, "Rina"), room, -40);
    const next = await tenant(t, "Sari");
    await t.refused(START, [next, room, 10], /Isi rencana keluar/);
    await t.q(`update tenancies set end_date = ${D} + 10 where id = $1`, [a]);
    await t.refused(START, [next, room, 9], /baru kosong/);
    const b = await stay(t, next, room, 10);
    await t.refused(START, [await tenant(t, "Dewi"), room, 20], /sudah dipesan/);
    const row = (await t.q("select status, end_date is not null as leaving, next_booking_start is not null as booked from room_overview where id = $1", [room]))[0];
    assert.deepEqual(row, { status: "terisi", leaving: true, booked: true });
    // The plan can come forward, but not move past the booking or disappear.
    await t.refused("update tenancies set end_date = null where id = $1", [a], /sudah dipesan mulai/);
    await t.refused(`update tenancies set end_date = ${D} + 11 where id = $1`, [a], /sudah dipesan mulai/);
    await t.q(`update tenancies set end_date = ${D} + 5 where id = $1`, [a]);
    // The new tenant only gets in once the old one has left.
    await t.refused("select check_in($1)", [b]);
    await t.q(`select move_out($1, ${D}, 0, null, true)`, [a]);
    await t.refused("select check_in($1)", [b], /7 hari/);
    await t.q(`select set_due_date($1, ${D} + 3)`, [b]);
    await t.q("select check_in($1)", [b]);
    assert.equal(await t.one("select tenant_name from room_overview where id = $1", [room]), "Sari");
  }));

test("pesanan batal: rencana keluar bebas diubah lagi", () =>
  as(db, OWNER, async (t) => {
    const room = await newRoom(t);
    const a = await stay(t, await tenant(t, "Rina"), room, -40);
    await t.q(`update tenancies set end_date = ${D} + 10 where id = $1`, [a]);
    const b = await stay(t, await tenant(t, "Sari"), room, 12);
    await t.q("select cancel_booking($1, 'Tidak jadi')", [b]);
    await t.q("update tenancies set end_date = null where id = $1", [a]);
  }));

const types = async (t) => Object.fromEntries((await t.q("select name, id from vehicle_types")).map((r) => [r.name, r.id]));
const SAVE = "select set_tenant_vehicles($1, $2::jsonb)";

test("parkir: biaya masuk tagihan sewa, batas dijaga, staf boleh mencatat", () =>
  as(db, OWNER, async (t) => {
    const T = await types(t);
    assert.deepEqual(Object.keys(T).sort(), ["Mobil", "Motor"]);
    await t.q("select set_parking(true, 2, $1::jsonb)", [JSON.stringify([{ id: T.Motor, name: "Motor", fee: 50000, places: 3 }, { id: T.Mobil, name: "Mobil", fee: 200000, places: 1 }])]);
    const room = await newRoom(t);
    const rina = await tenant(t, "Rina");
    const motor = { type_id: T.Motor, plate: " b 1234 xyz ", note: "Beat" };
    await t.refused(SAVE, [rina, JSON.stringify([motor, motor, motor])], /Paling banyak 2/);
    await t.q(SAVE, [rina, JSON.stringify([motor, motor])]);
    assert.equal(await t.one("select plate from tenant_vehicles limit 1"), "B 1234 XYZ");
    const s = await stay(t, rina, room, 0);
    const bill = (await t.q("select amount::int, fees_amount::int, fees_label from invoices where tenancy_id = $1 and kind = 'rent'", [s]))[0];
    assert.deepEqual(bill, { amount: 1100000, fees_amount: 100000, fees_label: "Parkir Motor 2x Rp100.000" });
    // Three places for motorbikes, two are taken.
    const room2 = await t.one("insert into rooms (code, floor) values ('9-2', 9) returning id");
    const sari = await tenant(t, "Sari");
    await t.refused(SAVE, [sari, JSON.stringify([motor, motor])], /penuh/);
    await t.be(STAFF);
    await t.q(SAVE, [sari, JSON.stringify([motor])]);
    await t.refused("select set_parking(false, null, '[]')", [], /Tidak diizinkan/);
    await t.be(OWNER);
    await stay(t, sari, room2, 0);
    // Editing keeps what is there; removing a kind keeps the vehicle's name.
    const id = await t.one("select id from tenant_vehicles where tenant_id = $1", [sari]);
    await t.q(SAVE, [sari, JSON.stringify([{ id, type_id: T.Motor, plate: "B 9 A" }])]);
    await t.q("select set_parking(true, null, $1::jsonb)", [JSON.stringify([{ id: T.Mobil, name: "Mobil", fee: 0, places: null }])]);
    assert.deepEqual((await t.q("select kind, plate, type_id from tenant_vehicles where id = $1", [id]))[0], { kind: "Motor", plate: "B 9 A", type_id: null });
    await t.q(SAVE, [sari, JSON.stringify([{ id, type_id: null, plate: "B 9 B" }])]);
    await t.q(SAVE, [sari, "[]"]);
    assert.equal(await t.one("select count(*)::int from tenant_vehicles where tenant_id = $1", [sari]), 0);
  }));

test("parkir mati atau kendaraan baru: tagihan lama tidak berubah", () =>
  as(db, OWNER, async (t) => {
    const T = await types(t);
    const rules = JSON.stringify([{ id: T.Motor, name: "Motor", fee: 50000, places: null }]);
    const room = await newRoom(t);
    const rina = await tenant(t, "Rina");
    const fees = (id) => t.one("select coalesce(sum(fees_amount), 0)::int from invoices where tenancy_id = $1", [id]);
    await t.q("select set_parking(true, null, $1::jsonb)", [rules]);
    await t.q(SAVE, [rina, JSON.stringify([{ type_id: T.Motor }])]);
    // Months before the vehicle was noted carry no parking fee.
    assert.equal(await fees(await stay(t, rina, room, -65)), 0);
    await t.q("select set_parking(false, null, $1::jsonb)", [rules]);
    const room2 = await t.one("insert into rooms (code, floor) values ('9-2', 9) returning id");
    const sari = await tenant(t, "Sari");
    await t.q(SAVE, [sari, JSON.stringify([{ type_id: T.Motor }])]);
    assert.equal(await fees(await stay(t, sari, room2, 0)), 0);
  }));

test("orang tanpa kos tidak melihat atau mengubah kendaraan", () =>
  as(db, OWNER, async (t) => {
    const rina = await tenant(t, "Rina");
    await t.q(SAVE, [rina, JSON.stringify([{ type_id: (await types(t)).Motor }])]);
    await t.be(STRANGER);
    assert.equal(await t.one("select count(*)::int from tenant_vehicles"), 0);
    assert.equal(await t.one("select count(*)::int from vehicle_types"), 0);
    await t.refused(SAVE, [rina, "[]"], /Tidak diizinkan/);
  }));
