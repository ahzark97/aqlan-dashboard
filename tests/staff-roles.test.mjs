// Cleaner and caretaker (migration 0086). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());
const D = "(now() at time zone 'Asia/Jakarta')::date";
const NO = /Hanya pemilik|tidak bisa|Tidak diizinkan|row-level security|Not allowed/;

// Rina lives in 1-1, Sari has booked 1-2.
async function kos(t) {
  await t.q("update document_requirements set level = 'off'");
  const who = (n, i) => t.one("insert into tenants (full_name, whatsapp) values ($1, $2) returning id", [n, "628120000000" + i]);
  const stay = (id, code, from, there) => t.one(`select start_tenancy($1, (select id from rooms where code = $2), 'single', null, ${D} + ($3)::int, 1000000, null, 0::smallint, 500000, $4)`, [id, code, from, there]);
  const a = await stay(await who("Rina", 1), "1-1", -40, true), b = await stay(await who("Sari", 2), "1-2", 2, false);
  await t.q("insert into payout_accounts (kind, name, number) values ('ewallet', 'GoPay', '081200000000')");
  await t.q("insert into monthly_fees (name, amount) values ('Air', 20000)");
  const laundry = await t.one("insert into services (kind, name, unit_price, unit_label) values ('tenant', 'Laundry', 8000, 'kg') returning id");
  await t.q(`select record_service_job($1, $2, ${D}, 2)`, [laundry, a]);
  await t.q(`select record_guest_stay($1, ${D} - 3, 1, 'Kakak')`, [a]);
  await t.q("select set_tenant_vehicles((select id from tenants where full_name = 'Rina'), jsonb_build_array(jsonb_build_object('type_id', (select id from vehicle_types order by sort_order limit 1), 'plate', 'B 1')))");
  await t.q("insert into tasks (title) values ('Sapu tangga')");
  return { a, b };
}
const role = (t, r) => t.q("select set_staff_role($1, $2)", [STAFF, r]);

test("staf yang sudah ada jadi caretaker, dan melihat yang sama seperti dulu", () => as(db, OWNER, async (t) => {
  await kos(t);
  assert.equal(await t.one("select staff_role from profiles where id = $1", [STAFF]), "caretaker");
  await t.be(STAFF);
  assert.equal(await t.one("select tenant_name from room_overview where code = '1-1'"), "Rina");
  assert.equal(await t.one("select count(*)::int from tenants"), 2);
}));

test("cleaner: kamar terisi kelihatan, penghuninya tidak", () => as(db, OWNER, async (t) => {
  const { a } = await kos(t);
  const all = await t.q("select code, status, next_booking_start from room_overview order by code");
  const count = (s) => t.one(`select count(*)::int from ${s}`);
  // There is something to hide, so "sees nothing" means something.
  for (const s of ["tenants", "tenancies", "tenant_vehicles", "guest_stays", "services", "service_jobs", "monthly_fees", "payout_accounts", "invoices"]) assert.ok((await count(s)) > 0, s);
  await role(t, "cleaner");
  await t.be(STAFF);
  assert.deepEqual(await t.q("select code, status, next_booking_start from room_overview order by code"), all);
  assert.equal(await t.one("select count(tenant_name)::int from room_overview"), 0);
  for (const s of ["tenants", "tenancies", "tenant_vehicles", "guest_stays", "services", "service_jobs", "monthly_fees", "payout_accounts", "message_templates", "quick_messages", "handovers", "tenant_documents", "contracts", "invoices", "payments", "expenses", "kos_secrets"])
    assert.equal(await count(s), 0, s);
  await t.refused(`select record_guest_stay($1, ${D}, 1, 'x')`, [a], NO);
  await t.refused("insert into tenants (full_name, whatsapp) values ('Baru', '6281200000009')", [], NO);
  assert.equal((await t.q("update rooms set notes = 'x' returning id")).length, 0);
}));

test("cleaner: tugas, foto, dan cek barang tetap bisa", () => as(db, OWNER, async (t) => {
  const { a } = await kos(t);
  await role(t, "cleaner");
  await t.be(STAFF);
  const task = await t.one("select id from tasks");
  await t.q("select set_task($1, 'done', 'Sudah')", [task]);
  await t.q("insert into tasks (title) values ('Beli sabun')");
  await t.q("insert into room_photos (tenancy_id, moment, spot, path) values ($1, 'in', 'Kasur', current_property_id() || '/a.jpg')", [a]);
  await t.q("select check_items(array(select id from facility_items limit 3))");
  assert.ok((await t.one("select count(*)::int from facility_items where last_checked_on is not null")) > 0);
}));

test("staf tidak bisa mengubah sewa, deposit, atau masa sewa langsung di database", () => as(db, OWNER, async (t) => {
  const { a, b } = await kos(t);
  await t.be(STAFF);
  for (const set of ["monthly_rate = 1", "deposit_amount = 0", "end_date = current_date", "status = 'ended', end_date = current_date", "rent_months = 12"])
    await t.refused(`update tenancies set ${set} where id = $1`, [a], NO);
  await t.refused("insert into tenants (full_name, whatsapp) values ('Baru', '6281200000009')", [], NO);
  await t.refused("update rooms set electricity_meter_no = '123456789' where code = '1-1'", [], NO);
  // What the app gives a caretaker still works.
  assert.equal((await t.q("update tenancies set notes = 'Suka kopi' where id = $1 returning id", [a])).length, 1);
  assert.equal((await t.q("update tenants set whatsapp = '6281200000077' where full_name = 'Rina' returning id")).length, 1);
  assert.equal((await t.q("update rooms set blocked_reason = 'maintenance' where code = '2-1' returning id")).length, 1);
  await t.q("select check_in($1)", [b]);
  assert.equal(await t.one("select status::text from tenancies where id = $1", [b]), "active");
  await t.q(`select record_guest_stay($1, ${D}, 1, 'Adik')`, [a]);
  // And the owner can do it all.
  await t.be(OWNER);
  assert.equal((await t.q("update tenancies set monthly_rate = 1200000 where id = $1 returning id", [a])).length, 1);
}));

test("hanya pemilik yang memilih peran, dan cleaner tidak pernah melihat uang", () => as(db, OWNER, async (t) => {
  await t.q("select set_staff_finance($1, true)", [STAFF]);
  await role(t, "cleaner");
  assert.equal(await t.one("select sees_finance from profiles where id = $1", [STAFF]), false);
  await t.refused("select set_staff_finance($1, true)", [STAFF], /kebersihan/);
  await t.refused("select set_staff_role($1, 'admin')", [STAFF], /Pilih peran/);
  await t.refused("select set_staff_role($1, 'cleaner')", [OWNER], /tidak ditemukan/);
  await t.be(STAFF);
  await t.refused("select set_staff_role($1, 'caretaker')", [STAFF], NO);
}));

test("undangan membawa peran, dan tanpa peran jadi caretaker", () => as(db, OWNER, async (t) => {
  const token = await t.one("select create_staff_invite('Tono', true)");
  await t.q("select set_invite_role($1, 'cleaner')", [token]);
  await t.be(STRANGER);
  await t.refused("select set_invite_role($1, 'caretaker')", [token], NO);
  await t.q("select accept_staff_invite($1, 'Tono')", [token]);
  assert.deepEqual((await t.q("select staff_role, sees_finance from profiles where id = $1", [STRANGER]))[0], { staff_role: "cleaner", sees_finance: false });
}));
