// Rent, prices and the bank account stay with who may see the money, also for
// someone who asks the database directly (0088, 0089). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());
const D = "(now() at time zone 'Asia/Jakarta')::date";
const RENT = 1234000, BANK = "9988776655", PRICE = 1777000;

// Rina lives in 1-1, Sari has booked 1-2, Tia moved out of 2-1 last month.
async function kos(t) {
  await t.q("update document_requirements set level = 'off'");
  await t.q(`update property_settings set property_name = 'Kos Uji', rate_single = ${PRICE}, rate_couple = 1888000, security_deposit_amount = 555000, booking_dp_amount = 333000,
    bank_name = 'BCA', bank_account_number = '${BANK}', bank_account_holder = 'Dewi', guest_fee_per_night = 50000, has_parking = true, vehicles_per_tenant = 1`);
  await t.q("insert into payout_accounts (kind, name, number) values ('ewallet', 'GoPay', '081299887766')");
  const who = (n, i) => t.one("insert into tenants (full_name, whatsapp) values ($1, $2) returning id", [n, "628120000000" + i]);
  const stay = (id, code, from, there) => t.one(`select start_tenancy($1, (select id from rooms where code = $2), 'single', null, ${D} + ($3)::int, ${RENT}, 1111000, 1::smallint, 500000, $4)`, [id, code, from, there]);
  const a = await stay(await who("Rina", 1), "1-1", -40, true), b = await stay(await who("Sari", 2), "1-2", 2, false), c = await stay(await who("Tia", 3), "2-1", -90, true);
  await t.q(`update tenancies set status = 'ended', end_date = ${D} - 3 where id = $1`, [c]);
  return { a, b, c };
}
const role = (t, r, money = false) => t.q("select set_staff_role($1, $2)", [STAFF, r]).then(() => t.q("select set_staff_finance($1, $2)", [STAFF, money]));
const n = (t, s) => t.one(`select count(*)::int from ${s}`);
const rooms = "select code, status, tenant_name, occupant_type::text, end_date, next_booking_start from room_overview order by code";

test("caretaker tanpa izin uang: tabel sewa, harga, dan rekening tertutup", () => as(db, OWNER, async (t) => {
  const { a } = await kos(t);
  for (const s of ["tenancies", "property_settings", "payout_accounts"]) assert.ok((await n(t, s)) > 0, s);
  await role(t, "caretaker");
  await t.be(STAFF);
  for (const s of ["tenancies", "property_settings", "payout_accounts", "room_rates", "invoices", "payments", "deposits_held"]) assert.equal(await n(t, s), 0, s);
  // Asking for something else, or through a function, gives nothing away either.
  assert.equal(await t.one(`select count(*)::int from rooms r join tenancies s on s.room_id = r.id and s.monthly_rate = ${RENT}`), 0);
  assert.equal(await t.one("select base from rent_after_discount($1, 1)", [a]), null);
  assert.equal((await t.q("update tenancies set notes = monthly_rate::text returning id")).length, 0);
  assert.equal((await t.q("update property_settings set rate_single = 1 returning 1")).length, 0);
}));

test("tidak ada satu angka pun di yang boleh dibaca caretaker dan cleaner", () => as(db, OWNER, async (t) => {
  await kos(t);
  const names = (await t.q("select table_name from information_schema.tables where table_schema = 'public'")).map((r) => r.table_name);
  // Everything someone can read, in one text, searched for the amounts.
  const seen = async () => { const out = {}; for (const s of names) { await t.q("savepoint r"); try { out[s] = JSON.stringify(await t.q(`select * from public.${s}`)); } catch { await t.q("rollback to savepoint r"); } } return out; };
  const secret = new RegExp([RENT, 1111000, PRICE, 1888000, 555000, 333000, BANK, "081299887766"].join("|"));
  const leaks = (o) => Object.keys(o).filter((k) => secret.test(o[k]));
  // The owner must be found with them, or this looks at nothing.
  const own = leaks(await seen());
  for (const k of ["tenancies", "property_settings", "payout_accounts", "invoices"]) assert.ok(own.includes(k), k);
  for (const r of ["caretaker", "cleaner"]) {
    await t.be(OWNER); await role(t, r); await t.be(STAFF);
    assert.deepEqual(leaks(await seen()), [], r);
  }
  await t.be(STRANGER);
  assert.deepEqual(leaks(await seen()), []);
  assert.equal(await n(t, "stays") + await n(t, "kos_info"), 0);
}));

test("caretaker tetap melihat kamar, penghuni, dan data kos", () => as(db, OWNER, async (t) => {
  const { a, c } = await kos(t);
  const before = await t.q(rooms);
  await role(t, "caretaker");
  await t.be(STAFF);
  assert.deepEqual(await t.q(rooms), before); // no room twice, no name missing
  assert.equal(await n(t, "stays"), 3);
  const s = (await t.q("select status::text, start_date, monthly_rate, intro_rate, deposit_amount from stays where id = $1", [a]))[0];
  assert.deepEqual([s.status, s.monthly_rate, s.intro_rate, s.deposit_amount], ["active", null, null, null]);
  assert.ok(s.start_date);
  assert.equal(await t.one("select status::text from stays where id = $1", [c]), "ended");
  const k = (await t.q("select * from kos_info"))[0];
  assert.deepEqual([k.property_name, Number(k.guest_fee_per_night), k.rate_single, k.bank_account_number], ["Kos Uji", 50000, null, null]);
}));

test("caretaker tetap bisa check-in, catatan, tamu, dan kendaraan", () => as(db, OWNER, async (t) => {
  const { a, b } = await kos(t);
  const type = await t.one("select id from vehicle_types order by sort_order limit 1");
  await role(t, "caretaker");
  await t.be(STAFF);
  await t.q("select note_stay($1, 'Budi', ' Suka kopi ')", [a]);
  await t.q("select check_in($1)", [b]);
  await t.q(`select record_guest_stay($1, ${D}, 1, 'Adik')`, [a]);
  const cars = (k) => ["select set_tenant_vehicles((select tenant_id from stays where id = $1), $2)", [a, JSON.stringify(Array.from({ length: k }, (_, i) => ({ type_id: type, plate: "B " + i })))]];
  await t.q(...cars(1));
  await t.refused(...cars(2), /Paling banyak 1/);
  await t.be(OWNER);
  const s = (await t.q("select notes, husband_name, monthly_rate::int from tenancies where id = $1", [a]))[0];
  assert.deepEqual(s, { notes: "Suka kopi", husband_name: null, monthly_rate: RENT });
  assert.equal(await t.one("select status::text from tenancies where id = $1", [b]), "active");
  assert.equal(await t.one("select count(*)::int from staff_log where about = 'tenancies'"), 2);
}));

test("tampilan baru hanya untuk dibaca, juga oleh pemilik", () => as(db, OWNER, async (t) => {
  await kos(t);
  for (const q of ["update stays set notes = 'x'", "delete from stays", "update kos_info set property_name = 'x'", "delete from kos_info", "insert into kos_info (property_name) values ('x')"]) await t.refused(q, [], /permission denied/);
}));

test("cleaner: tidak ada penghuni, dan tidak bisa check-in atau menulis catatan", () => as(db, OWNER, async (t) => {
  const { a, b } = await kos(t);
  await role(t, "cleaner");
  await t.be(STAFF);
  assert.equal(await n(t, "stays"), 0);
  assert.equal(await t.one("select property_name from kos_info"), "Kos Uji");
  assert.equal(await t.one("select count(tenant_id)::int from cleaner_stays()"), 0);
  await t.refused("select check_in($1)", [b], /Not allowed/);
  await t.refused("select note_stay($1, '', 'x')", [a], /Tidak diizinkan/);
}));

test("admin, dan caretaker yang boleh lihat uang, membaca seperti biasa", () => as(db, OWNER, async (t) => {
  const { a } = await kos(t);
  const before = await t.q(rooms);
  for (const [r, money] of [["admin", false], ["caretaker", true]]) {
    await t.be(OWNER); await role(t, r, money); await t.be(STAFF);
    assert.equal(Number(await t.one("select monthly_rate from tenancies where id = $1", [a])), RENT, r);
    assert.equal(await t.one("select bank_account_number from property_settings"), BANK, r);
    assert.equal(await n(t, "payout_accounts"), 1, r);
    assert.deepEqual(await t.q(rooms), before, r);
  }
}));

test("kos lain: tidak ada yang bocor, dan check-in atau catatan ditolak", () => as(db, OWNER, async (t) => {
  const { a, b } = await kos(t);
  await t.be(STRANGER);
  await t.q("select create_kos('Kos Dua', 'Pemilik Dua', true)");
  assert.equal(await n(t, "stays"), 0);
  assert.deepEqual((await t.q("select property_name from kos_info")).map((r) => r.property_name), ["Kos Dua"]);
  await t.refused("select check_in($1)", [b], /bisa check-in/);
  await t.refused("select note_stay($1, '', 'x')", [a], /tidak ditemukan/);
}));

// A new column: decide here whether staff may see it, and leave amounts empty in 0088's views.
test("kolom baru di tabel sewa atau pengaturan harus diputuskan dulu", () => as(db, OWNER, async (t) => {
  const cols = async (s) => (await t.q("select column_name from information_schema.columns where table_schema = 'public' and table_name = $1", [s])).map((r) => r.column_name);
  const missing = async (table, view) => { const has = new Set(await cols(view)); return (await cols(table)).filter((c) => !has.has(c)).sort(); };
  assert.deepEqual(await missing("tenancies", "stays"), ["deposit_returned_on", "ended_reason"]);
  assert.deepEqual(await missing("property_settings", "kos_info"), ["agent_commission_amount", "agent_name", "alert_emails", "alert_hour", "bill_alert_percent", "contract_body", "contract_stamp", "day_rate_one", "day_rate_two", "day_rent_on", "doc_retention_months", "email_off", "evict_warn_days", "late_fee_amount", "late_fee_cap", "late_fee_kind", "late_fee_since", "overdue_grace_days", "recap_hour", "updated_at"]);
}));
