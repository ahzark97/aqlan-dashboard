// Two kos in one database never see or touch each other's data, and plans
// limit what a kos can do. Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { openDb, as, OWNER, STAFF, STRANGER as OTHER } from "./db.mjs";

let db, tables;
before(async () => {
  db = await openDb(); await db.query("update private.signup_hold set hold = false");
  tables = (await as(db, "admin", (t) => t.q("select c.relname as n from pg_class c join pg_namespace s on s.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attname = 'property_id' where s.nspname = 'public' and c.relkind = 'r' order by 1"))).map((r) => r.n);
});
after(() => db.close());

const TODAY = "(now() at time zone 'Asia/Jakarta')::date";
const newKos = (t, trial = true) => t.one("select public.create_kos('Kos Dua', 'Pemilik Dua', $1)", [trial]);

// Puts at least one row in every table, as the signed-in owner.
async function fill(t, who) {
  await t.be(who);
  const ids = {};
  ids.room = await t.one("insert into rooms (code, floor) values ('9-1', 9) returning id");
  ids.room2 = await t.one("insert into rooms (code, floor) values ('9-2', 9) returning id");
  await t.q("insert into room_rates (room_id, rate_single) values ($1, 1500000)", [ids.room]);
  ids.tenant = await t.one("insert into tenants (full_name, whatsapp) values ('Rahasia', '6281200000000') returning id");
  ids.doc = await t.one("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', $2, $3, now()) returning id", [ids.tenant, `uji/${who}.jpg`, who]);
  await t.q("insert into tasks (title, room_id) values ('Cek lampu', $1)", [ids.room]);
  await t.q("select new_report_link($1)", [ids.room]);
  await t.q("select set_tenant_vehicles($1, jsonb_build_array(jsonb_build_object('type_id', (select id from vehicle_types limit 1), 'plate', 'B 1 A')))", [ids.tenant]);
  ids.fee = await t.one(`insert into monthly_fees (name, amount, all_rooms, starts_on) values ('Air', 50000, false, ${TODAY} - 60) returning id`);
  await t.q("insert into monthly_fee_rooms (fee_id, room_id) values ($1, $2)", [ids.fee, ids.room]);
  ids.tenancy = await t.one(`select start_tenancy($1, $2, 'single', null, ${TODAY}, 1000000, null, 0::smallint, 500000, false)`, [ids.tenant, ids.room]);
  await t.q("insert into handovers (tenancy_id, moment, items) values ($1, 'in', '[{\"name\":\"Atap\",\"ok\":true}]')", [ids.tenancy]);
  await t.q("insert into room_photos (tenancy_id, moment, spot, path) values ($1, 'in', 'Kamar mandi', current_property_id() || '/uji.jpg')", [ids.tenancy]);
  await t.q("select send_contract($1, $2, '', 'iVBORw0KGgo=')", [ids.tenancy, "Perjanjian sewa kamar antara pemilik dan penghuni, dibayar per bulan."]);
  ids.discount = await t.one("insert into rent_discounts (tenancy_id, name, kind, value, from_period, to_period, source) values ($1, 'Promo', 'amount', 1000, 5, 6, 'manual') returning id", [ids.tenancy]);
  ids.invoice = await t.one("select id from invoices where tenancy_id = $1 and kind = 'rent'", [ids.tenancy]);
  await t.q(`select record_payment($1, 1000, ${TODAY})`, [ids.invoice]);
  ids.payment = await t.one("select id from payments where invoice_id = $1", [ids.invoice]);
  await t.q("update property_settings set guest_fee_per_night = 70000, rate_single = 1000000");
  await t.q(`select record_guest_stay($1, ${TODAY}, 1)`, [ids.tenancy]);
  await t.q("update property_settings set relative_day_rate_one = 150000");
  const relative = await t.one(`select record_relative_stay($1, '9-2', ${TODAY}, 1, 1)`, [ids.tenancy]);
  ids.stay = await t.one("select id from guest_stays where invoice_id = $1", [relative]);
  ids.service = await t.one("insert into services (kind, name, unit_price, unit_label) values ('tenant', 'Laundry', 7000, 'kg') returning id");
  await t.q(`select record_service_job($1, $2, ${TODAY}, 2)`, [ids.service, ids.tenancy]);
  ids.bill = await t.one("insert into recurring_bills (category, name) values ('lainnya', 'Sampah') returning id");
  await t.q("select generate_monthly_bills()");
  ids.type = await t.one("select id from facility_types order by name limit 1");
  ids.item = await t.one("insert into facility_items (facility_type_id, room_id) values ($1, $2) returning id", [ids.type, ids.room]);
  await t.q(`insert into facility_events (item_id, event_type, event_date, condition_after) values ($1, 'pemeriksaan', ${TODAY}, 'tersedia')`, [ids.item]);
  await t.q("insert into building_meters (label, sort_order) values ('Utama', 9)");
  await t.q("insert into payout_accounts (kind, name, number, holder) values ('bank', 'BCA', '123456', 'Uji')");
  await t.q("insert into prepay_rules (months, kind, value) values (3, 'percent', 5)");
  await t.q("insert into message_templates (key, body) values ('pengingat', 'Halo {nama} {jumlah}')");
  await t.q("insert into doc_purge_log (tenant_name, files) values ('Rahasia', 1)");
  await t.q("select count_quick_message('harga', 'calon')");
  await t.q("insert into kos_secrets (wifi_name, gate_code) values ('Kos', '1234')");
  await t.q("select create_staff_invite('Budi')");
  await t.q("insert into imports (file_name, tenants) values ('uji.xlsx', 1)");
  await t.q("select set_job_people(null, null, null, null)");
  await t.q("select set_day_rent(true, 100000, null)");
  await t.q(`select book_day_rent('9-2', 'Tamu Uji', '6281200000008', 1, ${TODAY} + 200, 1, 'cash')`);
  await t.be("admin");
  await t.q("insert into staff_log (property_id, who_name, about, what) select property_id, 'Uji', 'tenants', 'add' from profiles where id = $1", [who]);
  await t.q("insert into alert_log (property_id, day) select property_id, '2026-01-01' from profiles where id = $1", [who]);
  return ids;
}

const kosOf = (t, who) => t.one("select property_id from profiles where id = $1", [who]);
// A fingerprint of everything one kos owns.
async function snapshot(t, kos) {
  await t.be("admin");
  const h = createHash("sha256");
  for (const n of tables) h.update(n + JSON.stringify(await t.q(`select md5(x::text) as m from public."${n}" x where property_id = $1 order by 1`, [kos])));
  return h.digest("hex");
}

async function twoKos(t) {
  const a = await fill(t, OWNER);
  await t.be(OTHER);
  await newKos(t);
  const b = await fill(t, OTHER);
  return { a, b, kosA: await kosOf(t, OWNER), kosB: await kosOf(t, OTHER) };
}

test("setiap tabel data punya kos, dan pengecualiannya diketahui", () =>
  as(db, "admin", async (t) => {
    const all = (await t.q("select c.relname as n from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r' order by 1")).map((r) => r.n);
    assert.deepEqual(all.filter((n) => !tables.includes(n)), ["properties", "subscription_orders", "user_preferences", "waitlist", "waitlist_survey"]);
    const locked = (await t.q("select tablename as n from pg_policies where policyname = 'own_kos_only' and permissive = 'RESTRICTIVE'")).map((r) => r.n);
    assert.deepEqual(tables.filter((n) => !locked.includes(n)), ["subscriptions"]); // has its own rule
  }));

test("dua kos: tidak ada satu baris pun milik kos lain yang terlihat", () =>
  as(db, "admin", async (t) => {
    const { kosA, kosB } = await twoKos(t);
    const empty = [];
    for (const n of tables) for (const k of [kosA, kosB]) if ((await t.one(`select count(*)::int from public."${n}" where property_id = $1`, [k])) === 0) empty.push(n);
    assert.deepEqual([...new Set(empty)], [], "tabel tanpa isi tidak teruji");
    for (const [who, mine] of [[OWNER, kosA], [OTHER, kosB], [STAFF, kosA]]) {
      await t.be(who);
      const leaks = [];
      for (const n of [...tables, "invoice_overview"]) if ((await t.one(`select count(*)::int from public."${n}" where property_id <> $1`, [mine])) > 0) leaks.push(n);
      assert.deepEqual(leaks, [], who);
    }
    // Views without a kos column: names and totals of the other kos.
    await t.be(OTHER);
    assert.equal(await t.one("select count(*)::int from room_overview"), 2);
    assert.equal(await t.one("select count(*)::int from deposits_held"), 1);
    assert.equal(await t.one("select coalesce(sum(income_rent_and_fees), 0)::int from monthly_finance"), 101000); // 1000 rent + 100000 day guest, its own only
    assert.equal(await t.one("select count(*)::int from waitlist_survey"), 0);
    assert.equal(await t.one("select count(*)::int from properties"), 1);
  }));

test("pemilik lain tidak bisa mengubah, menghapus, atau menyusupkan data", () =>
  as(db, "admin", async (t) => {
    const { a, kosA } = await twoKos(t);
    const before = await snapshot(t, kosA);
    await t.be(OTHER);
    const tryIt = async (sql, args = []) => {
      await t.exec("savepoint x");
      try { const r = await t.q(sql, args); await t.exec("release savepoint x"); return r; } catch { await t.exec("rollback to savepoint x"); return null; }
    };
    for (const n of tables) {
      await tryIt(`update public."${n}" set property_id = property_id where property_id = $1`, [kosA]);
      await tryIt(`delete from public."${n}" where property_id = $1`, [kosA]);
      await tryIt(`update public."${n}" set property_id = $1`, [kosA]);
      await tryIt(`insert into public."${n}" select * from public."${n}"`);
    }
    await tryIt("insert into rooms (code, floor, property_id) values ('8-8', 8, $1)", [kosA]);
    await tryIt("insert into profiles (id, full_name, role, property_id) values (gen_random_uuid(), 'x', 'owner', $1)", [kosA]);
    await tryIt("update profiles set property_id = $1", [kosA]);
    // Every app function that takes an id, called with the other kos's ids.
    const byName = { p_clean: OWNER, p_money: OWNER, p_home: OWNER, p_repair: OWNER, p_tenancy_id: a.tenancy, p_tenant_id: a.tenant, p_room_id: a.room, p_new_room_id: a.room2, p_invoice_id: a.invoice, p_rent_invoice_id: a.invoice, p_payment_id: a.payment, p_service_id: a.service, p_stay_id: a.stay, p_id: a.discount ?? a.invoice, p_fee_id: a.invoice, p_job_id: a.service, p_user_id: STAFF, p_property: kosA };
    await t.be("admin");
    const fns = await t.q(`select p.proname, p.proargnames[1:p.pronargs] as names, string_to_array(oidvectortypes(p.proargtypes), ', ') as types from pg_proc p
      where p.pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute') and oidvectortypes(p.proargtypes) like '%uuid%' and prorettype <> 'trigger'::regtype and p.proname not like '%alert%'`);
    assert.ok(fns.length >= 18, `hanya ${fns.length} fungsi`);
    await t.be(OTHER);
    for (const f of fns) {
      const args = f.names.map((name, i) => {
        const type = f.types[i];
        const v = byName[name] ? `'${byName[name]}'` : type === "uuid[]" ? `array['${a.item}']` : type === "date" ? TODAY : /int|numeric/.test(type) ? "1" : type === "boolean" ? "true" : /occupant/.test(type) ? "'single'" : "'uji uji'";
        if (type === "uuid") assert.ok(byName[name], `${f.proname}: ${name} belum diuji`);
        return `${v}::${/occupant/.test(type) ? "public.occupant_type" : type}`;
      });
      await tryIt(`select public.${f.proname}(${args.join(", ")})`);
    }
    await tryIt("select save_rooms($1, '[]')", [JSON.stringify([{ id: a.room, code: "X" }])]);
    assert.equal(await t.one("select alert_digest($1)", [kosA]), null);
    assert.equal(await snapshot(t, kosA), before);
  }));

test("baris tidak bisa menunjuk ke data kos lain, bahkan lewat fungsi khusus", () =>
  as(db, "admin", async (t) => {
    const { kosA, kosB } = await twoKos(t);
    await t.be("admin");
    // From the foreign keys, not the triggers, so a missing trigger shows up.
    const links = await t.q(`select c.relname as child, a.attname as col, p.relname as parent from pg_constraint k
      join pg_class c on c.oid = k.conrelid join pg_class p on p.oid = k.confrelid
      join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
      where k.contype = 'f' and c.relname = any($1) and p.relname = any($1) and p.relname <> 'profiles'`, [tables]);
    const locks = Object.fromEntries((await t.q("select tgrelid::regclass::text as c, string_agg(encode(tgargs, 'escape'), '') as a from pg_trigger where tgname in ('zz_same_kos', 'zz_same_kos_import') group by 1")).map((r) => [r.c, r.a]));
    let checked = 0;
    for (const { child, col, parent } of links) {
      await t.refused(`update public."${child}" set "${col}" = (select id from public."${parent}" where property_id = $1 limit 1) where ctid = (select ctid from public."${child}" where property_id = $2 limit 1)`, [kosA, kosB]);
      assert.ok((locks[child] ?? "").includes(`${col}\\000${parent}\\000`), `${child}.${col} tanpa kunci`);
      checked++;
    }
    assert.ok(checked >= 20, `hanya ${checked} hubungan`);
  }));

test("berkas: KTP dan bukti bayar kos lain tidak bisa dibuka, ditimpa, atau disusupi", () =>
  as(db, "admin", async (t) => {
    const { kosA, kosB } = await twoKos(t);
    for (const n of ["lama/ktp.jpg", `${kosA}/x/ktp.jpg`, `${kosB}/y/ktp.jpg`]) await t.q("insert into storage.objects (bucket_id, name) values ('tenant-docs', $1)", [n]);
    const names = () => t.q("select name from storage.objects order by name").then((r) => r.map((x) => x.name));
    await t.be(OWNER);
    assert.deepEqual((await names()).sort(), [`${kosA}/x/ktp.jpg`, "lama/ktp.jpg"].sort());
    await t.be(OTHER);
    assert.deepEqual(await names(), [`${kosB}/y/ktp.jpg`]);
    for (const n of [`${kosA}/x/baru.jpg`, "lama/baru.jpg"]) for (const b of ["tenant-docs", "payment-proofs", "facility-photos", "kos-logo"]) await t.refused("insert into storage.objects (bucket_id, name) values ($1, $2)", [b, n], /row-level security/);
    await t.refused("update storage.objects set name = $1", [`${kosA}/z.jpg`], /row-level security/);
    await t.q("insert into storage.objects (bucket_id, name) values ('tenant-docs', $1)", [`${kosB}/baru.jpg`]);
  }));

test("kos baru: data awal netral, tanpa isi kos lain, dan hanya sekali per akun", () =>
  as(db, OTHER, async (t) => {
    await newKos(t);
    const [s] = await t.q("select * from property_settings");
    assert.equal(s.property_name, "Kos Dua");
    assert.deepEqual([s.agent_name, s.room_size, s.caretaker_name, s.rate_single, s.alert_emails], ["", "", null, null, ["x@example.test"]]);
    assert.equal(await t.one("select count(*)::int from rooms"), 0);
    assert.equal(await t.one("select count(*)::int from expense_categories"), 8);
    assert.equal(await t.one("select count(*)::int from document_requirements"), 6);
    const plan = await t.one("select my_plan()");
    assert.equal(plan.plan, "pro");
    assert.equal(plan.can_write, true);
    await t.refused("select create_kos('Kos Tiga', 'Pemilik', false)", [], /sudah punya kos/);
    // The same room code and names as another kos are fine.
    await t.q("insert into rooms (code, floor) values ('1-1', 1)");
    await t.be(OWNER);
    await t.refused("select create_kos('Kos Lagi', 'Pemilik', false)", [], /sudah punya kos/);
    await t.be(null);
    await t.refused("select create_kos('Kos Lagi', 'Pemilik', false)", [], /permission denied/);
  }));

test("masa coba habis: semua terlihat, tidak ada yang bisa diubah, foto KTP tetap bisa dihapus", () =>
  as(db, "admin", async (t) => {
    const { b, kosB } = await twoKos(t);
    await t.be("admin");
    await t.q(`update subscriptions set trial_until = ${TODAY} where property_id = $1`, [kosB]);
    await t.be(OTHER);
    assert.equal(await t.one("select can_write()"), true); // the last day still counts
    await t.be("admin");
    await t.q(`update subscriptions set trial_until = ${TODAY} - 1 where property_id = $1`, [kosB]);
    await t.be(OTHER);
    assert.equal(await t.one("select can_write()"), false);
    assert.equal(await t.one("select count(*)::int from tenants"), 1);
    await t.refused("insert into tenants (full_name, whatsapp) values ('Baru', '6281200000001')", [], /row-level security/);
    await t.refused("update tenants set full_name = 'Lain'", [], /row-level security/);
    await t.refused(`select record_payment($1, 1000, ${TODAY})`, [b.invoice]);
    await t.refused(`select record_guest_stay($1, ${TODAY}, 1)`, [b.tenancy], /Masa paket sudah habis/);
    await t.refused(`select record_service_job($1, $2, ${TODAY}, 1)`, [b.service, b.tenancy], /Masa paket sudah habis/);
    assert.equal(await t.one("select generate_due_invoices(400)"), 0);
    assert.equal(await t.one("select generate_monthly_bills()"), 0);
    assert.equal((await t.q("delete from tenants returning id")).length, 0);
    assert.equal((await t.q("delete from tenant_documents returning id")).length, 1);
    await t.be(OWNER);
    assert.equal(await t.one("select can_write()"), true);
    // Choosing Free opens it again.
    await t.be(OTHER);
    await t.q("select choose_free_plan()");
    await t.q("update tenants set full_name = 'Lain'");
  }));

test("batas kamar dan staf per paket; Free hanya kalau muat", () =>
  as(db, OTHER, async (t) => {
    const add = (from, to) => t.q(`insert into rooms (code, floor) select '1-' || n, 1 from generate_series(${from}, ${to}) n`);
    await newKos(t, false);
    await add(1, 10);
    await t.refused("insert into rooms (code, floor) values ('1-11', 1)", [], /paling banyak 10 kamar/);
    const kos = await kosOf(t, OTHER);
    await t.be("admin");
    await t.q(`update subscriptions set plan = 'pro', trial_until = ${TODAY} + 7 where property_id = $1`, [kos]);
    await t.be(OTHER);
    await add(11, 45); // no limit, in the trial too
    await t.refused("select choose_free_plan()", [], /punya 45 kamar/);
    await t.be("admin");
    await t.refused("update subscriptions set plan = 'basic' where property_id = $1", [kos], /subscriptions_plan_check/);
    await t.q("insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000d1'), ('00000000-0000-0000-0000-0000000000d2')");
    await t.q("insert into profiles (id, full_name, role, property_id) values ('00000000-0000-0000-0000-0000000000d1', 'Staf', 'staff', $1)", [kos]);
    await t.q("insert into profiles (id, full_name, role, property_id) values ('00000000-0000-0000-0000-0000000000d2', 'Staf', 'staff', $1)", [kos]);
    await t.q(`update subscriptions set plan = 'pro', paid_until = ${TODAY} + 30 where property_id = $1`, [kos]);
    await t.be(OTHER);
    await t.refused("select choose_free_plan()", [], /masih aktif/);
    await t.refused("update subscriptions set plan = 'juragan'", [], /permission denied/);
  }));

test("email harian: satu kos per email, hanya Pro, tidak pernah dua kali", () =>
  as(db, "admin", async (t) => {
    const { kosA, kosB } = await twoKos(t);
    await t.be("admin");
    await t.q("insert into private.app_secrets values ('alert', encode(sha256(convert_to('uji', 'UTF8')), 'hex')) on conflict (name) do update set sha256_hex = excluded.sha256_hex");
    await t.q("update property_settings set alert_hour = extract(hour from now() at time zone 'Asia/Jakarta')::int");
    await t.q("alter table invoices disable trigger user");
    await t.q(`update invoices set due_date = ${TODAY} - 20`);
    const claim = async () => { await t.be(null); return t.one("select daily_alert_claim('uji')"); };
    const first = await claim();
    assert.equal(first.property, kosA);
    assert.ok(first.rent.length > 0);
    await t.be("admin");
    await t.q("update subscriptions set plan = 'free', trial_until = null where property_id = $1", [kosB]);
    assert.equal((await claim()).not_now, true); // the other kos is on Free
    await t.be("admin");
    await t.q(`update subscriptions set plan = 'pro', trial_until = ${TODAY} where property_id = $1`, [kosB]); // the trial counts
    const own = (await t.q("select id from invoices where property_id = $1", [kosB])).map((r) => r.id);
    const second = await claim();
    assert.equal(second.property, kosB);
    assert.equal(second.kos, "Kos Dua");
    assert.ok(second.rent.length > 0 && second.rent.every((r) => own.includes(r.id)));
    assert.equal((await claim()).not_now, true);
    await t.q("select daily_alert_done('uji', 1, 1, 'gagal', $1)", [kosB]); // failed: may try again
    assert.equal((await claim()).property, kosB);
    await t.refused("select daily_alert_claim('salah')", [], /Not allowed/);
  }));

test("bayar langganan hanya mengubah kos yang membayar", () =>
  as(db, "admin", async (t) => {
    const { kosA, kosB } = await twoKos(t);
    await t.be("admin");
    await t.q("insert into private.app_secrets values ('gateway', encode(sha256(convert_to('uji', 'UTF8')), 'hex'))");
    await t.be(OTHER);
    const o = await t.one("select subscription_start('uji', 'pro', 1, 79000, false)");
    await t.be(OWNER);
    assert.equal(await t.one("select count(*)::int from subscription_orders"), 0);
    await t.be(null);
    assert.equal(await t.one("select subscription_settle('uji', $1, 'settlement', 'trx', 79000, 'QRIS', now(), false)", [o.order_id]), "paid");
    await t.be("admin");
    const [b] = await t.q("select plan, trial_until, paid_until is not null as paid from subscriptions where property_id = $1", [kosB]);
    assert.deepEqual(b, { plan: "pro", trial_until: null, paid: true });
    assert.equal(await t.one("select comped from subscriptions where property_id = $1", [kosA]), true);
  }));

test("undangan staf: sekali pakai, sesuai paket, dan akses bisa dihentikan", () =>
  as(db, OTHER, async (t) => {
    await newKos(t);
    const kos = await kosOf(t, OTHER);
    const lost = await t.one("select create_staff_invite('Sari')");
    const token = await t.one("select renew_staff_invite(id) from staff_invites");
    assert.equal(await t.one("select staff_invite_info($1)", [lost]), null); // the lost link is dead
    await t.refused("select renew_staff_invite(gen_random_uuid())", [], /sudah dipakai atau dibatalkan/);
    await t.be("admin");
    await t.q("update subscriptions set plan = 'free' where property_id = $1", [kos]);
    await t.be(OTHER);
    await t.refused("select create_staff_invite('Tono')", [], /paling banyak 0 staf/); // Free: none
    await t.be("admin");
    await t.q("update subscriptions set plan = 'pro' where property_id = $1", [kos]);
    await t.be(OTHER);
    // Pro: 3 staff, waiting invites included. Juragan has no limit.
    await t.q("select create_staff_invite('Dua'), create_staff_invite('Tiga')");
    await t.refused("select create_staff_invite('Empat')", [], /paling banyak 3 staf, termasuk undangan/);
    await t.be("admin");
    await t.q("update subscriptions set plan = 'juragan' where property_id = $1", [kos]);
    await t.be(OTHER);
    await t.q("select create_staff_invite('Empat')");
    await t.q("delete from staff_invites where name <> 'Sari'");
    await t.be("admin");
    await t.q("update subscriptions set plan = 'pro' where property_id = $1", [kos]);
    await t.be(OTHER);
    await t.refused("select token_hash from staff_invites", [], /permission denied/);
    const S = "00000000-0000-0000-0000-0000000000d1";
    await t.be("admin");
    await t.q("insert into auth.users (id) values ($1)", [S]);
    await t.be(null);
    assert.deepEqual(await t.one("select staff_invite_info($1)", [token]), { kos: "Kos Dua", name: "Sari", finance: false, role: "caretaker" });
    assert.equal(await t.one("select staff_invite_info('tebak')"), null);
    await t.be(S);
    await t.refused("select accept_staff_invite('tebak', 'Sari')", [], /sudah dipakai atau kedaluwarsa/);
    await t.q("select accept_staff_invite($1, 'Sari')", [token]);
    assert.equal(await kosOf(t, S), kos);
    assert.deepEqual([await t.one("select is_staff()"), await t.one("select is_owner()")], [true, false]);
    await t.refused("select accept_staff_invite($1, 'Sari')", [token], /sudah dipakai/);
    await t.refused("select remove_staff($1)", [OTHER], /Tidak diizinkan/);
    await t.refused("select create_staff_invite('Teman')", [], /Tidak diizinkan/);
    // The owner of another kos can't remove them; their own owner can.
    await t.be(OWNER);
    await t.refused("select remove_staff($1)", [S], /tidak ditemukan/);
    await t.be(OTHER);
    await t.q("select remove_staff($1)", [S]);
    await t.be(S);
    assert.equal(await t.one("select is_staff()"), false);
    assert.equal(await t.one("select count(*)::int from expense_categories"), 0);
    await t.refused("select create_kos('Kos Baru', 'Sari', false)", [], /sudah punya kos/);
    // Invited again: access comes back. An expired link never works.
    await t.be(OTHER);
    const again = await t.one("select create_staff_invite('Sari')");
    await t.be("admin");
    await t.q("update staff_invites set expires_at = now() - interval '1 minute'");
    await t.be(S);
    await t.refused("select accept_staff_invite($1, 'Sari')", [again], /kedaluwarsa/);
    await t.be("admin");
    await t.q("update staff_invites set expires_at = now() + interval '1 minute'");
    await t.be(S);
    await t.q("select accept_staff_invite($1, 'Sari')", [again]);
    assert.equal(await t.one("select is_staff()"), true);
  }));

test("satu kos dihapus: semua tabelnya kosong, kos lain tidak berubah sedikit pun", () => as(db, "admin", async (t) => {
  await fill(t, OWNER);
  await t.be(OTHER); await newKos(t);
  await fill(t, OTHER);
  await t.be("admin");
  await t.q("insert into private.app_secrets values ('alert', encode(sha256(convert_to('x', 'UTF8')), 'hex')) on conflict (name) do update set sha256_hex = excluded.sha256_hex");
  const [mine, theirs] = [await kosOf(t, OWNER), await kosOf(t, OTHER)], before = await snapshot(t, mine);
  await t.q("update private.close_switch set live = true");
  await t.be(OTHER); await t.q("select close_ask('Kos Dua', 'coba')");
  await t.be("admin"); await t.q("update private.close_switch set live = false");
  assert.equal(await t.one("select close_finish('x', $1)", [theirs]), false, "sakelar mati");
  await t.q("update private.close_switch set live = true");
  assert.equal(await t.one("select close_finish('x', $1)", [theirs]), false, "belum tanggalnya");
  await t.q(`update private.closing set delete_on = ${TODAY}`);
  assert.equal(await t.one("select close_finish('x', $1)", [mine]), false, "tidak diminta");
  assert.equal(await t.one("select close_finish('x', $1)", [theirs]), true);
  for (const n of tables) assert.equal(await t.one(`select count(*)::int from public."${n}" where property_id = $1`, [theirs]), 0, n);
  assert.equal(await t.one("select count(*)::int from properties where id = $1", [theirs]), 0);
  assert.equal(await snapshot(t, mine), before);
}));
