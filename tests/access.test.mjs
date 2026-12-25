// Who can see what: every table needs row level security, and money and ID
// documents are for owners only. Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db, tables;
before(async () => {
  db = await openDb();
  tables = await as(db, "admin", (t) => t.q("select c.relname as name, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'"));
});
after(() => db.close());

async function fill(t) {
  await t.be(OWNER);
  const id = await t.one("insert into public.tenants (full_name, whatsapp) values ('Penghuni Uji', '6281200000000') returning id");
  await t.q("insert into public.tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', 'uji/ktp.jpg', $2, now())", [id, OWNER]);
  const ten = await t.one("select public.start_tenancy($1, (select id from public.rooms where code = '1-1'), 'single', null, (now() at time zone 'Asia/Jakarta')::date, 1000000, null, 0::smallint, 500000, false)", [id]);
  const inv = await t.one("select id from public.invoices where tenancy_id = $1 and kind = 'rent'", [ten]);
  await t.q("select public.record_payment($1, 1000, (now() at time zone 'Asia/Jakarta')::date)", [inv]);
  await t.be("admin");
  await t.q("insert into storage.objects (bucket_id, name) values ('tenant-docs', 'uji/ktp.jpg'), ('payment-proofs', 'uji/bukti.jpg')");
}
// Rows the current user can see; a refusal counts as none.
async function seen(t, table) {
  await t.exec("savepoint v");
  try {
    return await t.one(`select count(*)::int from ${table}`);
  } catch (e) {
    if (!/permission denied/.test(e.message)) throw e;
    return 0;
  } finally {
    await t.exec("rollback to savepoint v");
  }
}

test("semua tabel punya row level security", () => {
  assert.ok(tables.length >= 25);
  assert.deepEqual(tables.filter((x) => !x.rls).map((x) => x.name), []);
});

for (const [who, id] of [["pengunjung tanpa login", null], ["akun tanpa peran", STRANGER]]) {
  test(`${who} tidak melihat satu baris pun`, () =>
    as(db, OWNER, async (t) => {
      await fill(t);
      await t.be(id);
      const leaks = [];
      for (const { name } of tables) if ((await seen(t, `public."${name}"`)) > 0) leaks.push(name);
      for (const v of ["public.invoice_overview", "public.monthly_finance", "storage.objects"]) if ((await seen(t, v)) > 0) leaks.push(v);
      assert.deepEqual(leaks, []);
    }));
}

test("staf tidak melihat uang maupun dokumen KTP, pemilik melihatnya", () =>
  as(db, OWNER, async (t) => {
    await fill(t);
    const secret = ["public.invoices", "public.payments", "public.subscriptions", "public.subscription_orders", "public.expenses", "public.rent_discounts", "public.tenant_documents", "public.invoice_overview", "public.monthly_finance", "storage.objects"];
    await t.be(STAFF);
    const leaks = [];
    for (const s of secret) if ((await seen(t, s)) > 0) leaks.push(s);
    assert.deepEqual(leaks, []);
    await t.be(OWNER);
    for (const s of ["public.invoices", "public.payments", "public.tenant_documents", "storage.objects"]) assert.ok((await seen(t, s)) > 0, s);
  }));

test("staf tidak bisa menjadikan dirinya pemilik", () =>
  as(db, STAFF, async (t) => {
    await t.refused("insert into public.profiles (id, full_name, role) values ($1, $2, $3)", [STRANGER, "x", "owner"]);
    await t.exec("savepoint v");
    try {
      const changed = await t.q("update public.profiles set role = $2 where id = $1 returning id", [STAFF, "owner"]);
      assert.equal(changed.length, 0);
    } catch (e) {
      assert.match(e.message, /permission denied|row-level security/);
      await t.exec("rollback to savepoint v");
    }
    assert.equal(await t.one("select public.is_owner()"), false);
  }));

test("kamar salah tambah bisa dihapus pemilik, kamar yang pernah dihuni tidak", () =>
  as(db, OWNER, async (t) => {
    await fill(t);
    await t.be(OWNER);
    const id = await t.one("insert into public.rooms (code, floor) values ('9-9', 9) returning id");
    await t.be(STAFF);
    assert.equal((await t.q("delete from public.rooms where id = $1 returning id", [id])).length, 0);
    await t.be(OWNER);
    assert.equal((await t.q("delete from public.rooms where id = $1 returning id", [id])).length, 1);
    await assert.rejects(t.q("delete from public.rooms where code = '1-1'"), (e) => ["23503", "23001"].includes(e.code));
  }));
