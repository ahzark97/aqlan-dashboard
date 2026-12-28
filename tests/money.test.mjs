// Money rules, checked against the real migrations. Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF } from "./db.mjs";

let db;
before(async () => {
  db = await openDb();
});
after(() => db.close());

const TODAY = "(now() at time zone 'Asia/Jakarta')::date";

// A made-up tenant with a checked KTP, moved in `start` (a SQL date).
async function tenant(t, { room = "1-1", start = TODAY, rent = 1000000, deposit = 500000, docs = ["ktp_tenant"], type = "single", existing = false, intro = null } = {}) {
  await t.be(OWNER);
  const id = await t.one("insert into public.tenants (full_name, whatsapp) values ('Penghuni Uji', '6281200000000') returning id");
  for (const d of docs) {
    await t.q("insert into public.tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, $2, gen_random_uuid()::text, $3, now())", [id, d, OWNER]);
  }
  const sql = `select public.start_tenancy($1, (select id from public.rooms where code = $2), $3, $4, ${start}, $5, $6, $7, $8, $9)`;
  const args = [id, room, type, type === "single" ? null : "Suami Uji", rent, intro, intro ? 1 : 0, deposit, existing];
  return { id, sql, args, start: async () => t.one(sql, args) };
}
const bill = (t, tenancy, kind = "rent", n = 1) =>
  t.q("select * from public.invoices where tenancy_id = $1 and kind = $2 and coalesce(period_index, 1) = $3", [tenancy, kind, n]).then((r) => r[0]);
const pay = (t, id, amount, on = TODAY) => t.one(`select public.record_payment($1, $2, ${on})`, [id, amount]);
const owner = (name, fn) => test(name, () => as(db, OWNER, fn));

owner("pindah masuk membuat satu tagihan sewa dan satu tagihan deposit", async (t) => {
  const ten = await (await tenant(t)).start();
  assert.equal((await bill(t, ten)).amount, 1000000);
  assert.equal((await bill(t, ten, "deposit")).amount, 500000);
  assert.equal(await t.one("select count(*)::int from public.invoices where tenancy_id = $1", [ten]), 2);
});

owner("tanpa KTP yang diverifikasi, tidak bisa masuk", async (t) => {
  const x = await tenant(t, { docs: [] });
  await t.refused(x.sql, x.args, /KTP penyewa/);
});

owner("pasutri butuh KTP suami dan buku nikah atau KK", async (t) => {
  const a = await tenant(t, { type: "married_couple", docs: ["ktp_tenant"] });
  await t.refused(a.sql, a.args, /KTP suami/);
  const b = await tenant(t, { type: "married_couple", docs: ["ktp_tenant", "ktp_husband"] });
  await t.refused(b.sql, b.args, /Buku nikah atau KK/);
  const c = await tenant(t, { type: "married_couple", docs: ["ktp_tenant", "ktp_husband", "kk"] });
  assert.ok(await c.start());
});

owner("satu kamar tidak bisa ditempati dua penghuni aktif", async (t) => {
  await (await tenant(t)).start();
  const b = await tenant(t);
  await t.refused(b.sql, b.args);
});

owner("satu bulan tidak pernah ditagih dua kali", async (t) => {
  const ten = await (await tenant(t, { start: `(${TODAY} - interval '65 days')::date` })).start();
  await t.q("select public.generate_due_invoices(7)");
  const count = () => t.one("select count(*)::int from public.invoices where tenancy_id = $1 and kind = 'rent'", [ten]);
  const first = await count();
  assert.ok(first >= 3);
  assert.equal(await t.one("select public.generate_due_invoices(7)"), 0);
  assert.equal(await count(), first);
});

owner("masuk tanggal 31: jatuh tempo Februari tanggal 28, Maret kembali 31", async (t) => {
  const ten = await (await tenant(t)).start();
  await t.be("admin");
  await t.q("update public.tenancies set start_date = '2027-01-31', billing_start = null where id = $1", [ten]);
  const due = await t.q("select public.period_start(x, n)::text as d from public.tenancies x, generate_series(1, 3) n where x.id = $1 order by n", [ten]);
  assert.deepEqual(due.map((r) => r.d), ["2027-01-31", "2027-02-28", "2027-03-31"]);
});

owner("bayar sebagian lalu lunas; kelebihan bayar dan bayar lagi ditolak", async (t) => {
  const b = await bill(t, await (await tenant(t)).start());
  const status = () => t.one("select status from public.invoices where id = $1", [b.id]);
  await pay(t, b.id, 400000);
  assert.equal(await status(), "partial");
  const sql = `select public.record_payment($1, $2, ${TODAY})`;
  await t.refused(sql, [b.id, 600001], /melebihi sisa/);
  await t.refused(sql, [b.id, 0], /lebih dari 0/);
  await pay(t, b.id, 600000);
  assert.equal(await status(), "paid");
  await t.refused(sql, [b.id, 1], /sudah lunas/);
});

owner("tanggal bayar di masa depan ditolak", async (t) => {
  const b = await bill(t, await (await tenant(t)).start());
  await t.refused(`select public.record_payment($1, 1000, ${TODAY} + 1)`, [b.id], /masa depan/);
});

owner("membatalkan pembayaran mengembalikan tagihan; pembayaran tidak bisa diedit atau dihapus", async (t) => {
  const b = await bill(t, await (await tenant(t)).start());
  const p = await pay(t, b.id, 1000000);
  await t.refused("update public.payments set amount = 1 where id = $1", [p], /tidak bisa diedit/);
  await t.refused("delete from public.payments where id = $1", [p], /permission denied/);
  await t.refused("select public.void_payment($1, '')", [p], /alasan/);
  await t.q("select public.void_payment($1, 'salah catat')", [p]);
  assert.equal(await t.one("select status from public.invoices where id = $1", [b.id]), "unpaid");
});

owner("denda harian: mulai setelah masa tenggang, berhenti di batas, tidak dobel", async (t) => {
  await t.q(`update public.property_settings set late_fee_kind = 'daily', late_fee_amount = 10000, late_fee_cap = 50000, overdue_grace_days = 3, late_fee_since = ${TODAY} - 60`);
  const b = await bill(t, await (await tenant(t)).start());
  const fee = async (daysLate) => {
    await t.q(`update public.invoices set due_date = ${TODAY} - $2::int where id = $1`, [b.id, daysLate]);
    return t.one("select public.late_fee_amount($1)", [b.id]);
  };
  assert.equal(await fee(3), 0);
  assert.equal(await fee(4), 10000);
  assert.equal(await fee(8), 50000);
  assert.equal(await fee(30), 50000);
  const f1 = await t.one("select public.charge_late_fee($1)", [b.id]);
  assert.equal(await t.one("select public.charge_late_fee($1)", [b.id]), f1);
  await t.q("select public.waive_late_fee($1, 'bank telat')", [f1]);
  assert.equal(await t.one("select status from public.invoices where id = $1", [f1]), "void");
});

owner("denda tidak berlaku mundur dan berhenti saat sewa lunas", async (t) => {
  await t.q(`update public.property_settings set late_fee_kind = 'daily', late_fee_amount = 10000, late_fee_cap = null, overdue_grace_days = 3, late_fee_since = ${TODAY} - 5`);
  const b = await bill(t, await (await tenant(t)).start());
  await t.q(`update public.invoices set due_date = ${TODAY} - 10 where id = $1`, [b.id]);
  assert.equal(await t.one("select public.late_fee_amount($1)", [b.id]), 0);
  await t.q(`update public.property_settings set late_fee_since = ${TODAY} - 60`);
  assert.equal(await t.one("select public.late_fee_amount($1)", [b.id]), 70000);
  await pay(t, b.id, 1000000, `${TODAY} - 5`); // 5 hari telat, 3 hari tenggang
  assert.equal(await t.one("select public.late_fee_amount($1)", [b.id]), 20000);
});

owner("keluar kos: deposit kembali tidak bisa lebih dari yang dibayar, potongan butuh alasan", async (t) => {
  const ten = await (await tenant(t, { start: `${TODAY} - 20` })).start();
  await pay(t, (await bill(t, ten, "deposit")).id, 500000);
  const sql = `select public.move_out($1, ${TODAY}, $2, $3)`;
  await t.refused(sql, [ten, 500001, null], /antara 0 dan/);
  await t.refused(sql, [ten, 400000, null], /alasan potongan/);
  await t.q(sql, [ten, 400000, "kunci hilang"]);
  const row = (await t.q("select status, deposit_returned_amount from public.tenancies where id = $1", [ten]))[0];
  assert.deepEqual(row, { status: "ended", deposit_returned_amount: 400000 });
});

owner("keluar paksa: deposit menutup utang sekali saja di laporan", async (t) => {
  const ten = await (await tenant(t, { start: `${TODAY} - 20` })).start();
  await pay(t, (await bill(t, ten, "deposit")).id, 500000);
  await t.q(`select public.force_move_out($1, ${TODAY}, 'tidak bayar')`, [ten]);
  assert.equal((await bill(t, ten)).status, "partial");
  const m = await t.q("select income_rent_and_fees::int as rent, income_deposit_kept::int as kept from public.monthly_finance where month = date_trunc('month', " + TODAY + ")::date");
  assert.deepEqual(m, [{ rent: 0, kept: 500000 }]);
});

owner("deposit yang diterima bukan pemasukan", async (t) => {
  const ten = await (await tenant(t)).start();
  await pay(t, (await bill(t, ten, "deposit")).id, 500000);
  await pay(t, (await bill(t, ten)).id, 1000000);
  assert.equal(await t.one("select sum(income_rent_and_fees)::int from public.monthly_finance"), 1000000);
});

owner("bayar 6 bulan di muka memakai potongan dan melunasi 6 tagihan", async (t) => {
  await t.q("insert into public.prepay_rules (months, kind, value) values (6, 'percent', 5)");
  const ten = await (await tenant(t)).start();
  const quote = (await t.q("select total::int, normal::int from public.prepay_quote($1, 6)", [ten]))[0];
  assert.deepEqual(quote, { total: 5700000, normal: 6000000 });
  assert.equal(Number(await t.one(`select public.record_prepayment($1, 6, ${TODAY})`, [ten])), 5700000);
  assert.equal(await t.one("select count(*)::int from public.invoices where tenancy_id = $1 and kind = 'rent' and status = 'paid'", [ten]), 6);
});

owner("komisi agen muncul belum dibayar saat check-in, baru jadi pengeluaran setelah ditandai lunas", async (t) => {
  await t.q("update public.property_settings set agent_commission_amount = 500000");
  const ten = await (await tenant(t)).start();
  const row = () => t.q("select amount::int, paid_on is null as unpaid, due_date is null as no_due from public.expenses where commission_tenancy_id = $1", [ten]);
  assert.deepEqual(await row(), [{ amount: 500000, unpaid: true, no_due: true }]);
  await t.q("select public.generate_due_invoices(7)");
  const b = await bill(t, ten);
  await pay(t, b.id, b.amount);
  assert.equal((await row())[0].unpaid, true);
  await t.q(`update public.expenses set paid_on = ${TODAY} where commission_tenancy_id = $1`, [ten]);
  assert.equal((await row())[0].unpaid, false);
});

owner("tagihan rutin yang dibayar bulan berikutnya: tetap di bulannya, jatuh tempo sebulan kemudian", async (t) => {
  await t.q("insert into public.recurring_bills (name, category, due_day, due_next_month) values ('Gaji Uji', 'lainnya', 2, true), ('Biasa Uji', 'lainnya', 2, false)");
  const due = (m) => t.q("select description as d, period_month::text as m, due_date::text as due from public.expenses where period_month = $1 and description like '% Uji' order by 1", [m]);
  await t.q("select public.generate_monthly_bills('2026-12-15')");
  await t.q("select public.generate_monthly_bills('2027-02-01')");
  assert.deepEqual(await due("2026-12-01"), [{ d: "Biasa Uji", m: "2026-12-01", due: "2026-12-02" }, { d: "Gaji Uji", m: "2026-12-01", due: "2027-01-02" }]);
  assert.deepEqual((await due("2027-02-01")).map((r) => r.due), ["2027-02-02", "2027-03-02"]);
});

owner("jatuh tempo tanggal 29–31: di bulan pendek jadi hari terakhirnya", async (t) => {
  await t.q("insert into public.recurring_bills (name, category, due_day, due_next_month) values ('A Uji', 'lainnya', 31, false), ('B Uji', 'lainnya', 31, true)");
  const due = async (m) => { await t.q("select public.generate_monthly_bills($1)", [m]); return (await t.q("select due_date::text as due from public.expenses where period_month = $1 and description like '% Uji' order by description", [m])).map((r) => r.due); };
  assert.deepEqual(await due("2026-12-01"), ["2026-12-31", "2027-01-31"]);
  assert.deepEqual(await due("2027-01-01"), ["2027-01-31", "2027-02-28"]);
  assert.deepEqual(await due("2027-02-01"), ["2027-02-28", "2027-03-31"]); // back to the 31st
  assert.deepEqual(await due("2027-04-01"), ["2027-04-30", "2027-05-31"]);
  assert.equal(await t.one("select day_in_month('2028-02-10', 30)::text"), "2028-02-29");
  await t.refused("update public.recurring_bills set due_day = 32 where name = 'A Uji'", [], /due_day/);
});

owner("biaya bulanan masuk ke tagihan sewa berikutnya", async (t) => {
  await t.q(`insert into public.monthly_fees (name, amount, all_rooms, starts_on) values ('Air', 50000, true, ${TODAY} - 1)`);
  const b = await bill(t, await (await tenant(t)).start());
  assert.equal(b.amount, 1050000);
  assert.equal(b.fees_amount, 50000);
});

test("staf tidak bisa membatalkan pembayaran, menagih denda, atau mengeluarkan penghuni", () =>
  as(db, OWNER, async (t) => {
    const ten = await (await tenant(t)).start();
    const b = await bill(t, ten);
    const p = await pay(t, b.id, 1000000);
    await t.be(STAFF);
    await t.refused("select public.void_payment($1, 'coba')", [p], /pemilik/);
    await t.refused("select public.charge_late_fee($1)", [b.id], /pemilik/);
    await t.refused(`select public.move_out($1, ${TODAY}, 0)`, [ten], /pemilik/);
    await t.refused(`select public.force_move_out($1, ${TODAY}, 'coba')`, [ten], /pemilik/);
  }));

owner("jenis biaya buatan pemilik: dipakai tagihan, ikut pindah ke tagihan lama, dan bisa dihapus", async (t) => {
  await t.be(OWNER);
  const type = await t.one("insert into public.expense_categories (name, sort_order) values ('Legalitas Uji', 500) returning id");
  const other = await t.one("select id from public.expense_categories where builtin = 'lainnya'");
  const rec = await t.one("insert into public.recurring_bills (name, category) values ('Izin Uji', 'lainnya') returning id");
  await t.q(`insert into public.expenses (category, description, period_month, amount, paid_on, recurring_bill_id) values ('lainnya', 'Izin Uji', date_trunc('month', ${TODAY})::date, 100000, ${TODAY}, $1)`, [rec]);
  const now = () => t.one("select c.name from public.expenses e join public.expense_categories c on c.id = e.category_id where e.recurring_bill_id = $1", [rec]);
  assert.equal(await now(), "Lainnya");
  await t.q("update public.recurring_bills set category_id = $1 where id = $2", [type, rec]);
  await t.q("update public.expenses set category_id = $1 where recurring_bill_id = $2", [type, rec]);
  assert.equal(await now(), "Legalitas Uji");
  for (const table of ["expenses", "recurring_bills"]) await t.q(`update public.${table} set category_id = $1 where category_id = $2`, [other, type]);
  await t.q("delete from public.expense_categories where id = $1", [type]);
  assert.equal(await now(), "Lainnya");
});

owner("biaya bulanan dan parkir yang berubah ikut ke tagihan yang belum jatuh tempo, bukan yang lain", async (t) => {
  const ten = await (await tenant(t, { start: `${TODAY} - 40`, existing: true })).start();
  // The next bill, made ahead of time: due in a few days, nothing paid.
  const next = await t.one(`insert into public.invoices (tenancy_id, kind, period_index, period_start, period_end, amount, due_date) values ($1, 'rent', 9, ${TODAY} + 5, ${TODAY} + 35, 1000000, ${TODAY} + 5) returning id`, [ten]);
  const today = await t.one(`insert into public.invoices (tenancy_id, kind, period_index, period_start, period_end, amount, due_date) values ($1, 'rent', 10, ${TODAY}, ${TODAY} + 4, 1000000, ${TODAY}) returning id`, [ten]);
  const row = async (id) => (await t.q("select amount::int a, fees_amount::int f, fees_label l from public.invoices where id = $1", [id]))[0];
  const REFRESH = "select public.refresh_rent_fees()";
  assert.equal(await t.one(REFRESH), 0);
  await t.q("insert into public.monthly_fees (name, amount, all_rooms) values ('Air', 25000, true)");
  assert.equal(await t.one(REFRESH), 1);
  assert.deepEqual(await row(next), { a: 1025000, f: 25000, l: "Air Rp25.000" });
  assert.deepEqual(await row(today), { a: 1000000, f: 0, l: null });
  const motor = await t.one("select id from public.vehicle_types where name = 'Motor'");
  await t.q("select public.set_parking(true, 2, $1)", [JSON.stringify([{ id: motor, name: "Motor", fee: 75000, places: 10 }])]);
  await t.q("select public.set_tenant_vehicles((select tenant_id from public.tenancies where id = $1), $2)", [ten, JSON.stringify([{ type_id: motor }])]);
  assert.equal(await t.one("select public.refresh_rent_fees($1)", [ten]), 1);
  assert.deepEqual(await row(next), { a: 1100000, f: 100000, l: "Air Rp25.000, Parkir Motor Rp75.000" });
  assert.equal(await t.one(REFRESH), 0);
  // Something paid: the amount is settled.
  await pay(t, next, 200000);
  await t.q("delete from public.monthly_fees");
  assert.equal(await t.one(REFRESH), 0);
  assert.equal((await row(next)).a, 1100000);
  await t.be(null);
  await t.refused(REFRESH, [], /permission denied/);
});
