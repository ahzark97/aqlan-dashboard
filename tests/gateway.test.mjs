// Kozin subscriptions: what counts as paid, and what never may. Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

const SECRET = "rahasia-uji";
let db;
before(async () => {
  db = await openDb();
  await db.query("insert into private.app_secrets (name, sha256_hex) values ('gateway', encode(sha256(convert_to($1, 'UTF8')), 'hex'))", [SECRET]);
});
after(() => db.close());

const start = async (t, plan, months, amount, sandbox = false) => {
  await t.be(OWNER);
  const o = await t.one("select public.subscription_start($1, $2, $3, $4, $5)", [SECRET, plan, months, amount, sandbox]);
  await t.be(null); // Midtrans' messages arrive without anyone signed in
  return o;
};
const settle = (t, order, amount, { status = "settlement", sandbox = false } = {}) =>
  t.one("select public.subscription_settle($1, $2, $3, $4, $5, 'QRIS', now(), $6)", [SECRET, order, status, "trx-" + order, amount, sandbox]);
const buy = async (t, plan, months, amount) => settle(t, (await start(t, plan, months, amount)).order_id, amount);
// Plan now, and how far paid_until is from "today plus n months plus d days".
const sub = async (t, months = 0, days = 0) => {
  await t.be("admin");
  const [r] = await t.q("select plan, paid_until - ((now() at time zone 'Asia/Jakarta')::date + $2::int + make_interval(months => $1::int))::date as off from public.subscriptions", [months, days]);
  await t.be(null);
  return r;
};
// An ordinary owner on Free, unlike Kozin's own kos.
const open = (name, fn) => test(name, () => as(db, null, async (t) => {
  await t.be("admin");
  await t.q("update public.subscriptions set plan = 'free', comped = false");
  await t.be(null);
  await fn(t);
}));

open("bayar Pro sebulan mengaktifkan paket; pesan berulang tidak dihitung dua kali", async (t) => {
  const o = await start(t, "pro", 1, 79000);
  assert.equal(await settle(t, o.order_id, 79000), "paid");
  assert.equal(await settle(t, o.order_id, 79000), "already");
  assert.equal(await settle(t, o.order_id, 79000, { status: "expire" }), "already");
  assert.deepEqual(await sub(t, 1), { plan: "pro", off: 0 });
});

open("bayar setahun dan perpanjang lebih awal: sisa hari tidak hilang", async (t) => {
  await buy(t, "pro", 12, 790000);
  assert.deepEqual(await sub(t, 12), { plan: "pro", off: 0 });
  await buy(t, "pro", 12, 790000);
  const s = await sub(t, 24);
  assert.equal(s.plan, "pro");
  assert.ok(Math.abs(s.off) <= 1, `selisih ${s.off} hari`);
});

open("naik paket: sisa hari dihitung sesuai harganya", async (t) => {
  await buy(t, "pro", 1, 79000);
  await t.be("admin");
  await t.q("update public.subscriptions set paid_until = (now() at time zone 'Asia/Jakarta')::date + 20");
  await buy(t, "juragan", 1, 149000); // 20 x 79000 / 149000 = 11 days
  const s = await sub(t, 1, 11);
  assert.equal(s.plan, "juragan");
  assert.ok(Math.abs(s.off) <= 1, `selisih ${s.off} hari`);
});

open("langganan yang sudah habis mulai lagi dari hari ini", async (t) => {
  await t.be("admin");
  await t.q("update public.subscriptions set plan = 'pro', monthly_rate = 79000, paid_until = (now() at time zone 'Asia/Jakarta')::date - 90");
  await buy(t, "pro", 1, 79000);
  assert.deepEqual(await sub(t, 1), { plan: "pro", off: 0 });
});

open("Juragan bisa dibayar", async (t) => {
  assert.equal(await buy(t, "juragan", 1, 179000), "paid");
  assert.deepEqual(await sub(t, 1), { plan: "juragan", off: 0 });
});

open("pending, kedaluwarsa, batal, jumlah salah: paket tidak aktif", async (t) => {
  for (const status of ["pending", "deny", "cancel", "expire"]) {
    assert.equal(await settle(t, (await start(t, "pro", 1, 79000)).order_id, 79000, { status }), status);
  }
  assert.equal(await settle(t, (await start(t, "pro", 1, 79000)).order_id, 1000), "review");
  assert.equal((await sub(t)).plan, "free");
});

open("uji coba (sandbox) tidak pernah mengaktifkan paket", async (t) => {
  const o = await start(t, "pro", 1, 79000, true);
  assert.equal(await settle(t, o.order_id, 79000), "unknown"); // sandbox order, live server
  assert.equal(await settle(t, o.order_id, 79000, { sandbox: true }), "test");
  assert.equal((await sub(t)).plan, "free");
});

open("ketuk bayar dua kali memakai pembayaran yang sama; pilihan lain menutup yang lama", async (t) => {
  const a = await start(t, "pro", 1, 79000);
  await t.q("select public.subscription_opened($1, $2, 'https://contoh.test/a')", [SECRET, a.order_id]);
  assert.equal((await start(t, "pro", 1, 79000)).order_id, a.order_id);
  assert.deepEqual((await start(t, "pro", 12, 790000)).stale, [a.order_id]);
});

open("uang dikembalikan masuk daftar cek", async (t) => {
  const o = await start(t, "pro", 1, 79000);
  await settle(t, o.order_id, 79000);
  assert.equal(await settle(t, o.order_id, 79000, { status: "refund" }), "refund");
  await t.be(OWNER);
  assert.ok(await t.one("select review_reason from public.subscription_orders"));
});

open("hanya pemilik lewat server yang bisa memulai; tidak ada yang bisa mengubah langsung", async (t) => {
  const go = "select public.subscription_start($1, 'pro', 1, 1, false)";
  await t.refused(go, [SECRET], /permission denied/);
  await t.be(OWNER);
  await t.refused(go, ["salah"], /Not allowed/); // an owner can't set their own price
  await t.refused("update public.subscriptions set plan = 'pro'", [], /permission denied/);
  await t.refused("insert into public.subscriptions (plan) values ('pro')", [], /permission denied/);
  await t.refused("select public.subscription_settle('salah', 'x', 'settlement', 't', 1, 'x', now(), false)", [], /Not allowed/);
  for (const who of [STAFF, STRANGER]) {
    await t.be(who);
    await t.refused(go, [SECRET], /Not allowed/);
    assert.equal(await t.one("select count(*)::int from public.subscriptions"), 0);
  }
});

test("kos milik Kozin gratis dan tidak bisa ditagih", () => as(db, OWNER, async (t) => {
  assert.deepEqual((await t.q("select plan, comped from public.subscriptions"))[0], { plan: "pro", comped: true });
  await t.refused("select public.subscription_start($1, 'pro', 1, 79000, false)", [SECRET], /gratis/);
}));

open("bayar saat masa coba: sisa hari masa coba tidak hangus", async (t) => {
  const trial = async (days) => {
    await t.be("admin");
    await t.q("update public.subscriptions set plan = 'pro', monthly_rate = null, paid_until = null, trial_until = (now() at time zone 'Asia/Jakarta')::date + $1::int", [days]);
  };
  await trial(10);
  await buy(t, "pro", 1, 79000);
  const s = await sub(t, 1, 10);
  assert.equal(s.plan, "pro");
  assert.ok(Math.abs(s.off) <= 1, `selisih ${s.off} hari`);
  await trial(10);
  await buy(t, "juragan", 1, 119000);
  assert.ok(Math.abs((await sub(t, 1, 10)).off) <= 1);
  await trial(-3); // already over: starts today
  await buy(t, "pro", 1, 79000);
  assert.deepEqual(await sub(t, 1), { plan: "pro", off: 0 });
});
