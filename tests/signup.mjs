// A new kos owner and an invited staff member, start to finish, through the
// built app (build it as described in flow.mjs):
//   npm run test:daftar     (add "-- --stay" to keep it open for a look)
// Nothing here reaches the internet, Supabase or real data.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import sharp from "sharp";
import { supabase } from "./fakes.mjs";
import { OWNER, STRANGER as NEW } from "./db.mjs";

const PORT = "4104", APP = `http://localhost:${PORT}`;
const sb = await supabase(4999);
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1", SIGNUP_OPEN: "1", GATEWAY_SECRET: "", MIDTRANS_SERVER_KEY: "", MIDTRANS_CLIENT_KEY: "", SENTRY_DSN: "", CRON_SECRET: "cron-uji", ALERT_SECRET: "alarm-uji", RESEND_API_KEY: "" };
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", PORT], { env, stdio: ["ignore", "pipe", "pipe"] });
let log = ""; app.stdout.on("data", (d) => (log += d)); app.stderr.on("data", (d) => (log += d));
const stop = async (code) => { app.kill(); await sb.close(); process.exit(code); };

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600;
const session = (id, sig) => "sb-localhost-auth-token=base64-" + b64({ access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id, exp, role: "authenticated", aud: "authenticated" })}.${sig}`, refresh_token: "x", expires_at: exp, expires_in: 3600, token_type: "bearer", user: { id } });
const fresh = session(NEW, "newnewnewnew"), founder = session(OWNER, "ownerownerow");

const get = (path, cookie = "") => fetch(APP + path, { headers: { cookie }, redirect: "manual" });
const raw = async (path, cookie) => (await get(path, cookie)).text();
const text = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const page = async (path, cookie) => text(await raw(path, cookie));
// Submits the form that holds a button, as a browser without JavaScript would.
const press = async (path, cookie, label, fields = {}) => {
  const html = (await raw(path, cookie)).replace(/<!--.*?-->/g, "").match(/<form[\s\S]*?<\/form>/g)?.find((f) => f.includes(label));
  assert.ok(html, `tombol "${label}" tidak ada di ${path}`);
  const form = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) form.append(m[1], (m[2] ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  const res = await fetch(APP + path, { method: "POST", body: form, redirect: "manual", headers: { origin: APP, cookie } });
  return { status: res.status, to: res.headers.get("location"), body: text(await res.text()) };
};
const q = async (s, a) => (await sb.db.query(s, a)).rows;
const step = (s) => console.log("✔", s);
const kosOf = async (id) => (await q("select property_id, role, active from profiles where id = $1", [id]))[0];

try {
  for (let i = 0; ; i++) { try { await fetch(`${APP}/robots.txt`); break; } catch { if (i > 60) throw new Error("app didn't start"); await new Promise((r) => setTimeout(r, 250)); } }

  const home = await raw("/");
  assert.match(home, /href="\/daftar"/);
  assert.doesNotMatch(home, /Bagaimana cara membayar Kozin/); // no Midtrans keys here
  assert.match(text(home), /Daftar di web HP dan komputer/);
  assert.match(await page("/daftar"), /Buat akun Kozin/);
  // Sign-up and sign-in both lead back to the intro page.
  for (const p of ["/daftar", "/login"]) assert.match(await page(p), /Halaman utama/);
  step("pendaftaran terbuka di halaman depan");

  // Google: off to Supabase with a safe way back, and clear words when it fails.
  const viaGoogle = async (path) => new URL((await press(path, "", "Lanjut dengan Google", {})).to);
  const go = await viaGoogle("/daftar");
  assert.equal(go.origin + go.pathname, "http://localhost:4999/auth/v1/authorize");
  assert.equal(go.searchParams.get("provider"), "google");
  assert.ok(go.searchParams.get("code_challenge"));
  assert.equal(go.searchParams.get("redirect_to"), `${APP}/login/konfirmasi?lewat=google&next=%2F`);
  assert.equal((await viaGoogle("/login")).searchParams.get("provider"), "google");
  const back = async (extra) => (await get(`/login/konfirmasi?lewat=google&next=%2F&${extra}`)).headers.get("location");
  assert.equal(await back("error=access_denied&error_code=signup_disabled"), `${APP}/login?google=belum`);
  assert.equal(await back("error=server_error"), `${APP}/login?google=gagal`);
  assert.equal(await back("code=palsu"), `${APP}/login?google=gagal`);
  assert.match(await page("/login?google=belum"), /belum terdaftar di Kozin/);
  step("masuk dengan Google: pergi dan pulang ke alamat yang benar");

  const good = { email: "Baru@Example.test ", password: "Rahasia12345", setuju: "on" };
  for (const [bad, why] of [[{ email: "x" }, /alamat email yang benar/], [{ password: "pendek" }, /minimal 10 karakter/], [{ password: "tanpaangkabesar" }, /1 huruf besar/], [{ setuju: "" }, /Centang persetujuan/]])
    assert.match((await press("/daftar", "", "Buat akun", { ...good, ...bad })).body, why);
  assert.equal(sb.signups.length, 0);
  assert.match((await press("/daftar", "", "Buat akun", good)).body, /buka email Anda.*baru@example\.test/);
  assert.equal(sb.signups[0].email, "baru@example.test");
  assert.equal(sb.signups[0].redirect, `${APP}/login/konfirmasi?next=%2Fmulai`);
  assert.match((await press("/login", "", "Kata sandi", { email: "baru@example.test", password: "Rahasia12345" })).body, /belum dikonfirmasi.*Tautan baru sudah kami kirim/);
  assert.equal(sb.signups[1].type, "signup");
  assert.equal(sb.signups[1].redirect, `${APP}/login/konfirmasi?next=%2Fmulai`);
  assert.match((await press("/login", "", "Kata sandi", { email: "lain@example.test", password: "Salah12345" })).body, /Email atau kata sandi salah/);
  step("isian salah ditolak; akun dibuat dan email konfirmasi menuju langkah berikutnya");

  assert.equal((await get("/login/konfirmasi?next=/mulai")).headers.get("location"), `${APP}/login?email=terkonfirmasi`);
  assert.match(await page("/login?email=terkonfirmasi"), /Tautannya sudah dibuka/);
  assert.match((await get("/login/konfirmasi?next=//jahat.test")).headers.get("location"), /\/login\/lupa/);
  assert.equal((await get("/mulai")).headers.get("location"), "/login");
  step("tautan yang dibuka di perangkat lain diarahkan masuk, tidak pernah ke situs lain");

  assert.match(await page("/mulai", fresh), /Selamat datang di Kozin.*Coba Pro 14 hari.*Kamar atau rumah tanpa batas.*Mulai dengan Free.*10 kamar/);
  assert.match((await press("/mulai", fresh, "Lanjut ke setup", { nama: "Dewi", kos: "K" })).body, /Isi nama kos/);
  const made = await press("/mulai", fresh, "Lanjut ke setup", { nama: "Dewi", kos: "Kos Mawar", paket: "pro" });
  assert.match(made.to ?? "", /\/setup$/, JSON.stringify(made).slice(0, 300));
  const me = await kosOf(NEW), first = await kosOf(OWNER);
  assert.equal(me.role, "owner");
  assert.notEqual(me.property_id, first.property_id);
  step("pemilik baru membuat kosnya sendiri dengan masa coba Pro");

  // Waiting (0072): setup and invites work, everything else explains.
  assert.match(await page("/setup", fresh), /Anda di daftar tunggu\. Siapkan semuanya dulu/);
  assert.match(await page("/", fresh), /Tinggal menunggu dibukakan.*Admin Kozin memeriksa.*Belum ada yang perlu dibayar/);
  assert.match(await page("/langganan", fresh), /Admin Kozin memeriksa pendaftaran/);
  assert.match(await page("/akun", fresh), /Dewi Pemilik/);
  assert.doesNotMatch(await page("/akun", fresh), /Antrean pendaftar|Langganan/);
  assert.equal((await get("/akun/antrean", fresh)).status === 200 && /Kos Mawar.*Izinkan masuk/.test(await page("/akun/antrean", fresh)), false);
  assert.match(await page("/akun/antrean", founder), /Menunggu \(1\).*Kos Mawar.*Setup belum selesai.*Izinkan masuk/);
  await q("update subscriptions set let_in_at = now(), trial_until = (now() at time zone 'Asia/Jakarta')::date + 14 where property_id = $1", [me.property_id]);
  assert.match(await page("/akun/antrean", founder), /Tidak ada yang menunggu/);
  step("pendaftar menunggu setelah setup; hanya pemilik Kozin melihat antreannya");

  const setup = await page("/setup", fresh);
  assert.match(setup, /Masa coba Pro.*Sisa 14 hari, sampai/);
  assert.match(setup, /Kos Mawar/);
  assert.doesNotMatch(setup, /Aqlan|Didi|Ahza/);
  assert.match(await page("/setup?step=2", fresh), /Berapa kamar di tiap lantai/);
  assert.match(await page("/setup", founder), /Kost Aqlan Kemayoran/);
  assert.doesNotMatch(await page("/setup", founder), /Kos Mawar|Masa coba/);
  step("masing-masing hanya melihat kosnya sendiri");

  assert.match(await page("/akun", fresh), /Dewi Pemilik.*Langganan Pro, masa coba, sisa 14 hari.*Ganti kata sandi.*Keluar/);
  assert.match(await page("/akun", founder), /Langganan Pro, gratis untuk kos ini/);
  assert.match(await page("/langganan", fresh), /Paket sekarang Pro masa coba Aktif sampai.*Pakai paket Free/);
  const inv = await press("/setup/staf", fresh, "Buat undangan", { nama: "Sari" });
  const link = inv.body.match(/\/gabung\?kode=[0-9a-f]{64}/)?.[0];
  assert.ok(link, inv.body.slice(0, 400));
  assert.match(await page("/setup/staf", fresh), /Sari Menunggu bergabung/);
  assert.doesNotMatch(await page("/setup/staf", founder), /Sari/);
  assert.match(await page(link), /Gabung ke Kos Mawar.*Buat akun dulu/);
  assert.match(await page(link, fresh), /sudah terhubung ke sebuah kos/);
  assert.match(await page("/gabung?kode=salah"), /Undangan tidak berlaku/);
  assert.match((await press(link, "", "Lanjut dengan Google", {})).to, /next%3D%252Fgabung%253Fkode%253D[0-9a-f]{64}/);
  step("undangan staf: sesuai paket, hanya terlihat di kosnya");

  // Trial over: everything visible, nothing changes, Free opens it again.
  await q("update subscriptions set trial_until = current_date - 2 where property_id = $1", [me.property_id]);
  assert.match(await page("/setup", fresh), /Masa coba sudah habis.*Semua data tetap bisa dilihat/);
  assert.match((await press("/setup/staf", fresh, "Buat undangan", { nama: "Tono" })).to ?? "", /\/langganan$/);
  assert.match(await page("/langganan", fresh), /Berakhir .* Data tetap bisa dilihat/);
  await press("/langganan", fresh, "Pakai paket Free");
  assert.equal((await q("select plan from subscriptions where property_id = $1", [me.property_id]))[0].plan, "free");
  assert.doesNotMatch(await page("/setup", fresh), /sudah habis/);
  step("masa coba habis: hanya-baca, lalu lanjut dengan Free");

  // Free owners see a sample of a Pro page, never the page itself.
  for (const p of ["/bill", "/laporan", "/fasilitas", "/tugas"]) {
    const text = await page(p, fresh);
    assert.match(text, /Ada di paket Pro ke atas/, p);
    assert.match(text, /Data buatan\. Boleh diketuk/, p);
  }
  assert.match((await get("/laporan/unduh?format=pdf", fresh)).headers.get("location"), /\/langganan$/);
  const staffPage = await page("/setup/staf", fresh);
  assert.match(staffPage, /Penjaga masuk dengan akunnya sendiri/);
  assert.doesNotMatch(staffPage, /id="undang"/); // the invite form
  step("fitur Pro terkunci di Free dengan penjelasan");

  // Two kos with an overdue bill in the same hour; sending fails (no email key).
  await q("insert into private.app_secrets values ('alert', encode(sha256(convert_to('alarm-uji', 'UTF8')), 'hex')) on conflict (name) do update set sha256_hex = excluded.sha256_hex");
  await q("update subscriptions set plan = 'pro', paid_until = current_date + 30 where property_id = $1", [me.property_id]);
  // Reports as files, on Pro.
  for (const [format, start] of [["pdf", "%PDF-"], ["xlsx", "PK"]]) for (const kind of ["rincian", "ringkasan", "kamar", "deposit", "tunggakan"]) {
    const r = await get(`/laporan/unduh?format=${format}&jenis=${kind}`, fresh);
    assert.equal(r.status, 200, `${kind} ${format}`);
    assert.match(r.headers.get("content-disposition"), new RegExp(`filename="kozin-kos-mawar-${kind}-[\\d-]+\\.${format}"`));
    assert.equal(r.headers.get("cache-control"), "private, no-store");
    assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0, start.length).toString(), start);
  }
  step("laporan bisa diunduh sebagai PDF dan Excel");

  await q("update property_settings set alert_hour = extract(hour from now() at time zone 'Asia/Jakarta')::int, alert_emails = '{uji@example.test}'");
  const cron = async (auth) => { const r = await fetch(`${APP}/api/alerts/daily`, { headers: { authorization: auth } }); return [r.status, r.status === 401 ? null : await r.json()]; };
  assert.equal((await cron("Bearer salah"))[0], 401);
  for (const k of [me.property_id, first.property_id]) await q("insert into expenses (property_id, category, category_id, description, period_month, amount, due_date) select $1, 'lainnya', c.id, 'Uji', date_trunc('month', current_date)::date, 1000, current_date - 10 from expense_categories c where c.property_id = $1 and builtin = 'lainnya'", [k]);
  assert.deepEqual(await cron("Bearer cron-uji"), [502, { sent: 0, quiet: 0, failed: 2 }]);
  assert.equal((await q("select 1 from alert_log")).length, 0); // may be tried again
  log = log.replace(/daily alert: send failed.*/g, "");
  await q("update expenses set due_date = current_date + 5");
  assert.deepEqual(await cron("Bearer cron-uji"), [200, { sent: 0, quiet: 2, failed: 0 }]);
  assert.deepEqual(await cron("Bearer cron-uji"), [200, { sent: 0, quiet: 0, failed: 0 }]);
  step("email harian: tiap kos sekali, dan yang gagal tidak menahan kos lain");

  // The owner's signature goes on receipts only: a bill is just a request to pay.
  const rent = await sb.db.transaction(async (tx) => {
    const one = async (sql, v = []) => Object.values((await tx.query(sql, v)).rows[0])[0];
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [OWNER]);
    const who = await one("insert into tenants (full_name, whatsapp) values ('Penghuni Uji', '6281200000000') returning id");
    await tx.query("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', 'uji/ktp.jpg', $2, now())", [who, OWNER]);
    const stay = await one("select start_tenancy($1, (select id from rooms where code = '1-1' and property_id = $2), 'single', null, (now() at time zone 'Asia/Jakarta')::date, 1000000, null, 0::smallint, 500000, false)", [who, first.property_id]);
    const bill = await one("select id from invoices where tenancy_id = $1 and kind = 'rent'", [stay]);
    await tx.query("select record_payment($1, 1000, (now() at time zone 'Asia/Jakarta')::date)", [bill]);
    return bill;
  });
  const [{ id: paidId }] = await q("select id from payments where invoice_id = $1", [rent]);
  const pictures = async (query = "") => {
    const r = await get(`/pembayaran/${rent}/pdf${query}`, founder);
    assert.equal(r.status, 200);
    return Buffer.from(await r.arrayBuffer()).toString("latin1").match(/\/Subtype \/Image/g)?.length ?? 0;
  };
  const [bill, receipt] = [await pictures(), await pictures(`?bayar=${paidId}`)];
  const ink = await sharp({ create: { width: 300, height: 120, channels: 4, background: "#123" } }).png().toBuffer();
  await fetch(`http://localhost:4999/storage/v1/object/payment-proofs/ttd/${OWNER}.png`, { method: "POST", body: ink, headers: { authorization: "Bearer x.ownerownerow" } });
  assert.ok((await pictures(`?bayar=${paidId}`)) > receipt, "kwitansi tanpa tanda tangan");
  assert.equal(await pictures(), bill, "tagihan ikut bertanda tangan");
  step("tanda tangan hanya di kwitansi, tidak di tagihan");

  // The same person as staff: money hidden, then allowed to look, then stopped.
  await q("update profiles set role = 'staff' where id = $1", [NEW]);
  for (const p of ["/pembayaran", "/bill", "/laporan"]) assert.match(await page(p, fresh), /Data keuangan hanya untuk pemilik/, p);
  assert.equal((await get("/laporan/unduh?format=pdf", fresh)).status, 403);
  await q("update profiles set sees_finance = true where id = $1", [NEW]);
  for (const p of ["/pembayaran", "/pembayaran?tab=riwayat", "/bill"]) {
    const text = await page(p, fresh);
    assert.match(text, /Hanya pemilik yang bisa mengubahnya/, p);
    assert.doesNotMatch(text, /Tandai lunas|Catat lunas|Tambah biaya|Kwitansi PDF/, p);
  }
  assert.doesNotMatch(await page("/laporan", fresh), /hanya untuk pemilik/);
  assert.equal((await get("/laporan/unduh?format=pdf", fresh)).status, 200);
  for (const p of ["/setup/staf", "/pengaturan"]) assert.match(await page(p, fresh), /hanya untuk pemilik|Hanya pemilik/i, p);
  step("staf: keuangan tersembunyi, atau hanya bisa dilihat kalau diizinkan");

  await q("update profiles set role = 'staff', active = false where id = $1", [NEW]);
  assert.match(await page("/setup", fresh), /Akses Anda dihentikan/);
  step("staf yang dihentikan tidak bisa membuka apa pun");

  assert.doesNotMatch(log, /Error|failed/i, log);
  console.log("\nSemua langkah lolos.");
  if (!process.argv.includes("--stay")) await stop(0);
  await q("update profiles set role = 'owner', active = true where id = $1", [NEW]);
  await q("update subscriptions set plan = 'pro', trial_until = current_date + 5 where property_id = $1", [me.property_id]);
  console.log("STAY", APP, "\nCOOKIE", fresh);
  setTimeout(() => stop(0), 480_000);
} catch (e) {
  console.error("✖", e.message.slice(0, 1500), "\n", log.slice(-2500));
  await stop(1);
}
