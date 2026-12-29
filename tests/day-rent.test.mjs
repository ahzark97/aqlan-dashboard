// An empty room by the day for someone who isn't a tenant (0095). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());
const D = "(now() at time zone 'Asia/Jakarta')::date";
const owner = (name, fn) => test(name, () => as(db, OWNER, fn));
const BOOK = (start, days, x = {}) => [`select book_day_rent($1, 'Tamu Contoh', '6281200000009', $2, ${D} + ${start}, ${days}, $3)`, [x.room ?? "1-1", x.people ?? 1, x.method ?? "cash"]];
async function on(t, one = 150000, two = 200000) {
  await t.be("admin");
  await t.q("update public.subscriptions set comped = true");
  await t.q("update document_requirements set level = 'off'");
  await t.be(OWNER);
  await t.q("select set_day_rent(true, $1, $2)", [one, two]);
}
const tenant = async (t, start, room = "1-1") => {
  const id = await t.one("insert into tenants (full_name, whatsapp) values ('Rina', '6281200000001') returning id");
  return [`select start_tenancy($1, (select id from rooms where code = '${room}'), 'single', null, ${D} + ${start}, 1000000, null, 0::smallint, 0, false)`, [id]];
};
const income = (t) => t.one(`select coalesce(sum(income_rent_and_fees), 0)::int from monthly_finance`);

owner("mati dari awal, hanya Pro dan hanya kos", async (t) => {
  await t.refused(...BOOK(0, 2), /belum dinyalakan/);
  await t.refused("select set_day_rent(true, null, null)", [], /Isi harga/);
  await t.refused("update property_settings set day_rent_on = true", [], /day_rent_check/);
  await t.be("admin");
  await t.q("update public.subscriptions set comped = false, plan = 'free', trial_until = null, paid_until = null");
  await t.be(OWNER);
  await t.refused("select set_day_rent(true, 150000, null)", [], /paket Pro/);
  await t.be("admin");
  await t.q("update public.subscriptions set comped = true"); await t.q("update public.property_settings set business_category = 'kontrakan'");
  await t.be(OWNER);
  await t.refused("select set_day_rent(true, 150000, null)", [], /hanya untuk kos/);
});

owner("dicatat lunas, masuk laporan; batal bisa dengan atau tanpa uangnya", async (t) => {
  await on(t, 150000, null);
  await t.refused(...BOOK(0, 2, { people: 2 }), /2 orang belum diisi/);
  await t.refused(...BOOK(0, 32), /1 sampai 31/);
  await t.refused(...BOOK(0, 2, { method: "deposit" }), /Cara bayar/);
  const base = await income(t);
  const a = await t.one(...BOOK(0, 3)), b = await t.one(...BOOK(3, 1));
  assert.equal(await income(t), base + 600000);
  await t.refused(...BOOK(2, 1), /sudah disewa harian/);
  await t.q("select cancel_day_rent($1, false)", [a]);
  await t.q("select cancel_day_rent($1, true)", [b]);
  assert.equal(await income(t), base + 150000);
  await t.refused("select cancel_day_rent($1, false)", [b], /tidak ditemukan/);
  await t.q(...BOOK(2, 2));
  await t.refused("update day_rents set amount = 1", [], /permission denied/);
  await t.refused("delete from day_rents", [], /permission denied/);
});

owner("penghuni bulanan didahulukan, dan tidak ada yang bertabrakan", async (t) => {
  await on(t);
  await t.q(...(await tenant(t, 10)));
  await t.refused(...BOOK(8, 3), /sudah dipesan mulai/);
  await t.q(...BOOK(7, 3));
  await t.q(...BOOK(0, 5, { room: "1-2" }));
  await t.refused(...(await tenant(t, 0, "1-2")), /disewa harian sampai/);
  await t.refused(...(await tenant(t, 3, "1-2")), /disewa harian sampai/);
  await t.q(...(await tenant(t, 5, "1-2")));
  await t.q(...(await tenant(t, 0, "2-1")));
  await t.refused(...BOOK(0, 1, { room: "2-1" }), /masih ditempati/);
  await t.q("update property_settings set relative_day_rate_one = 100000");
  await t.q(...BOOK(0, 2, { room: "2-2" }));
  const stay = "select record_relative_stay((select t.id from tenancies t join rooms r on r.id = t.room_id where r.code = '2-1'), '2-2', ";
  await t.refused(`${stay}${D} + 1, 1, 1)`, [], /disewa harian sampai/);
  await t.q(`${stay}${D} + 2, 2, 1)`);
  await t.refused(...BOOK(3, 1, { room: "2-2" }), /sudah disewa harian/);
});

owner("staf: tahu siapa di kamar, bukan uangnya; petugas kebersihan tidak tahu apa-apa; kos lain tidak ada", async (t) => {
  await on(t);
  const id = await t.one(...BOOK(0, 2));
  const seen = `select guest_name, days from day_guests(${D})`;
  await t.be(STAFF);
  assert.deepEqual(await t.q(seen), [{ guest_name: "Tamu Contoh", days: 2 }]);
  assert.equal(await t.one("select count(*)::int from day_rents"), 0);
  await t.refused(...BOOK(5, 1), /Tidak diizinkan/);
  await t.refused("select cancel_day_rent($1, false)", [id], /Tidak diizinkan/);
  await t.refused("select set_day_rent(false, null, null)", [], /Tidak diizinkan/);
  await t.be("admin"); await t.q("update profiles set staff_role = 'cleaner' where id = $1", [STAFF]);
  await t.be(STAFF); assert.deepEqual(await t.q(seen), []);
  await t.be(STRANGER); assert.deepEqual(await t.q(seen), []);
  await t.be(OWNER);
  await t.refused(`select book_day_rent('1-2', 'Tamu', '6281200000009', 1, ${D}, 1, 'cash', null, 'kos-lain/harian/x.jpg')`, [], /Foto KTP/);
  assert.equal(await t.one("select tip_facts() ->> 'day_rent'"), "true");
});
