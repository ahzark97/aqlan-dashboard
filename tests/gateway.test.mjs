// Automatic payments: what gets booked, and what never may. Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF } from "./db.mjs";

const SECRET = "rahasia-uji";
const TODAY = "(now() at time zone 'Asia/Jakarta')::date";
let db;
before(async () => {
  db = await openDb();
  await db.query("insert into private.app_secrets (name, sha256_hex) values ('gateway', encode(sha256(convert_to($1, 'UTF8')), 'hex'))", [SECRET]);
});
after(() => db.close());

async function bill(t) {
  await t.be(OWNER);
  const id = await t.one("insert into public.tenants (full_name, whatsapp) values ('Rina Sari Uji', '6281200000000') returning id");
  await t.q("insert into public.tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', gen_random_uuid()::text, $2, now())", [id, OWNER]);
  const ten = await t.one(`select public.start_tenancy($1, (select id from public.rooms where code = '1-1'), 'single', null, ${TODAY}, 1000000, null, 0::smallint, 500000, false)`, [id]);
  const inv = await t.one("select id from public.invoices where tenancy_id = $1 and kind = 'rent'", [ten]);
  await t.be(null); // from here on: the public server, not signed in
  return inv;
}
const start = (t, inv, sandbox = false) => t.one("select public.gateway_start($1, $2, $3)", [SECRET, inv, sandbox]);
const settle = (t, order, { status = "settlement", trx = "trx-1", amount = 1000000, sandbox = false } = {}) =>
  t.one("select public.gateway_settle($1, $2, $3, $4, $5, 'BCA VA', now(), $6)", [SECRET, order, status, trx, amount, sandbox]);
const state = async (t, inv) => {
  await t.be("admin");
  const r = (await t.q("select status, (select count(*)::int from public.payments where invoice_id = $1 and voided_at is null) as n from public.invoices where id = $1", [inv]))[0];
  await t.be(null);
  return r;
};
const open = (name, fn) => test(name, () => as(db, null, async (t) => fn(t, await bill(t))));

open("bayar online melunasi tagihan, dan pesan berulang tidak dihitung dua kali", async (t, inv) => {
  const o = await start(t, inv);
  assert.equal(o.amount, 1000000);
  assert.equal(await settle(t, o.order_id), "paid");
  assert.equal(await settle(t, o.order_id), "already");
  assert.equal(await settle(t, o.order_id, { status: "expire" }), "already");
  assert.deepEqual(await state(t, inv), { status: "paid", n: 1 });
});

open("uji coba (sandbox) tidak pernah mengubah tagihan asli", async (t, inv) => {
  const o = await start(t, inv, true);
  assert.equal(await settle(t, o.order_id, { sandbox: true }), "test");
  assert.deepEqual(await state(t, inv), { status: "unpaid", n: 0 });
  const o2 = await start(t, inv, true);
  assert.equal(await settle(t, o2.order_id, { trx: "trx-2", sandbox: false }), "unknown");
  const real = await start(t, inv, false);
  assert.equal(await settle(t, real.order_id, { trx: "trx-3", sandbox: true }), "unknown");
  assert.deepEqual(await state(t, inv), { status: "unpaid", n: 0 });
});

open("pending, kedaluwarsa, dan batal tidak melunasi", async (t, inv) => {
  for (const status of ["pending", "deny", "cancel", "expire"]) {
    const o = await start(t, inv);
    assert.equal(await settle(t, o.order_id, { status, trx: `trx-${status}` }), status);
  }
  assert.deepEqual(await state(t, inv), { status: "unpaid", n: 0 });
});

open("sudah dicatat tunai saat penghuni bayar online: uang masuk ke daftar perlu dicek", async (t, inv) => {
  const o = await start(t, inv);
  await t.be(OWNER);
  await t.q(`select public.record_payment($1, 1000000, ${TODAY})`, [inv]);
  await t.be(null);
  assert.equal(await settle(t, o.order_id), "review");
  assert.deepEqual(await state(t, inv), { status: "paid", n: 1 });
  await t.be(OWNER);
  assert.match(await t.one("select review_reason from public.gateway_orders"), /lunas/);
  const checking = async () => (await t.one("select public.gateway_bill($1, $2, false)", [SECRET, inv])).order.checking;
  assert.equal(await checking(), true);
  await t.q("update public.gateway_orders set reviewed_at = now()");
  assert.equal(await checking(), false);
  await t.refused("update public.gateway_orders set amount = 1", [], /permission denied/);
});

open("jumlah yang berbeda dari tagihan tidak dibukukan", async (t, inv) => {
  const o = await start(t, inv);
  assert.equal(await settle(t, o.order_id, { amount: 1000 }), "review");
  assert.deepEqual(await state(t, inv), { status: "unpaid", n: 0 });
});

open("ketuk bayar dua kali memakai pembayaran yang sama; sisa berubah membuat yang baru", async (t, inv) => {
  const a = await start(t, inv);
  await t.q("select public.gateway_opened($1, $2, 'https://contoh.test/a')", [SECRET, a.order_id]);
  assert.equal((await start(t, inv)).order_id, a.order_id);
  await t.be(OWNER);
  await t.q(`select public.record_payment($1, 400000, ${TODAY})`, [inv]);
  await t.be(null);
  const b = await start(t, inv);
  assert.notEqual(b.order_id, a.order_id);
  assert.equal(b.amount, 600000);
  assert.deepEqual(b.stale, [a.order_id]);
});

open("tagihan lunas atau batal tidak bisa dibayar lagi", async (t, inv) => {
  await settle(t, (await start(t, inv)).order_id);
  await t.refused("select public.gateway_start($1, $2, false)", [SECRET, inv], /tidak bisa dibayar/);
});

open("tanpa kata sandi server, semua fungsi ditolak", async (t, inv) => {
  await t.refused("select public.gateway_bill('salah', $1, false)", [inv], /Not allowed/);
  await t.refused("select public.gateway_start(null, $1, false)", [inv], /Not allowed/);
  await t.refused("select public.gateway_settle('', 'x', 'settlement', 't', 1, 'x', now(), false)", [], /Not allowed/);
  await t.refused("select * from public.gateway_open_orders('salah', false)", [], /Not allowed/);
  await t.refused("select * from public.gateway_orders", [], /permission denied/);
  await t.be(STAFF);
  assert.equal(await t.one("select count(*)::int from public.gateway_orders"), 0);
});

open("halaman bayar hanya menampilkan nama singkat, tanpa nomor HP", async (t, inv) => {
  const b = await t.one("select public.gateway_bill($1, $2, false)", [SECRET, inv]);
  assert.equal(b.tenant, "Rina S.");
  assert.equal(b.remaining, 1000000);
  assert.doesNotMatch(JSON.stringify(b), /62812|Sari/);
});
