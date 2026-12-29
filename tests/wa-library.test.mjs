// The ready-made WhatsApp messages. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { createJiti } = createRequire(import.meta.url)("jiti");
const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/i, "$1").replace(/%20/g, " ");
const { GROUPS, GROUP_LINK, LIBRARY, TOP, fillBody, forGroup, groupOfMessage, listMessages, ownKey, readWifis, unfill, usedFills, wifiText, wrongFills } = await createJiti(import.meta.url, { alias: { "@": root + "src" } }).import("../src/lib/wa-library.ts");

test("setiap pesan bawaan memakai isian yang dikenal, dan kuncinya unik", () => {
  assert.equal(new Set(LIBRARY.map((m) => m.key)).size, LIBRARY.length);
  for (const m of LIBRARY) {
    assert.deepEqual(wrongFills(m.body, m.audience), [], m.key);
    assert.ok(m.key.match(/^[a-z0-9_-]{2,60}$/), m.key);
  }
  for (const a of ["calon", "penghuni"]) assert.ok(LIBRARY.filter((m) => m.audience === a).length > TOP);
});

test("setiap pesan bawaan punya kelompok, dan tidak ada kelompok yang terlalu penuh", () => {
  for (const a of ["calon", "penghuni"]) for (const g of Object.keys(GROUPS[a])) {
    const n = LIBRARY.filter((m) => m.audience === a && groupOfMessage(m.key) === g).length;
    assert.ok(n >= 1 && n <= 6, `${g}: ${n}`);
  }
  for (const m of LIBRARY) assert.ok(groupOfMessage(m.key) in GROUPS[m.audience], m.key);
  assert.equal(groupOfMessage("own-1"), "own");
  const id = "1561570b-a1aa-4c89-bcf7-f567328f7126";
  assert.equal(groupOfMessage(ownKey(id, "calon", "booking")), "booking");
  assert.equal(ownKey(id, "calon", "aturan"), "own-" + id); // a group of the other list
  for (const a of ["calon", "penghuni"]) for (const g of Object.keys(GROUPS[a])) assert.match(ownKey(id, a, g), /^[a-z0-9_-]{2,60}$/);
});

test("WiFi dan kode gerbang tidak pernah untuk calon penyewa", () => {
  for (const m of LIBRARY.filter((m) => m.audience === "calon")) assert.ok(!usedFills(m.body).some((k) => k === "wifi" || k === "kode_gerbang"), m.key);
  assert.deepEqual(wrongFills("Kode {kode_gerbang}", "calon"), ["kode_gerbang"]);
  assert.deepEqual(wrongFills("Kode {kode_gerbang}", "penghuni"), []);
});

test("urutan: disematkan, paling sering dikirim, lalu bawaan; kata-kata pemilik dipakai", () => {
  const s = (key, o) => ({ key, audience: "calon", title: null, body: null, uses: 0, pinned: false, ...o });
  const list = listMessages([s("lokasi", { uses: 3 }), s("penuh", { pinned: true }), s("harga", { body: "Harga baru" }), s("own-1", { title: "Parkir", body: "Info parkir", uses: 9 })]).filter((m) => m.audience === "calon");
  assert.deepEqual(list.slice(0, 4).map((m) => m.key), ["penuh", "own-1", "lokasi", "perkenalan"]);
  assert.equal(list.find((m) => m.key === "harga").body, "Harga baru");
});

test("isian yang kosong terlihat", () => assert.equal(fillBody("Jam {jam} di {kos}", { kos: "Melati" }), "Jam … di Melati"));

test("WiFi: per lantai kalau ada, kalau tidak yang umum", () => {
  const all = { name: "Kos", password: "abc" }, more = [{ floor: 2, name: "Kos-2", password: "" }, { floor: 1, name: "Kos-1", password: "x" }];
  assert.equal(wifiText(all, more, 2), "Kos-2");
  assert.equal(wifiText(all, more, 3), "Kos, kata sandi: abc");
  assert.equal(wifiText(all, more, null), "Umum: Kos, kata sandi: abc\nLantai 1: Kos-1, kata sandi: x\nLantai 2: Kos-2");
  assert.equal(wifiText(all, [], null), "Kos, kata sandi: abc");
  assert.equal(wifiText({ name: "", password: "" }, [], 1), "");
  assert.deepEqual(readWifis([{ floor: 1, name: " A ", password: 5 }, { floor: 1, name: "B" }, { floor: "x", name: "C" }, { floor: 2, name: "" }]), [{ floor: 1, name: "A", password: "" }]);
  assert.deepEqual(readWifis("x"), []);
});

test("ke grup: menyapa semua, tanpa nama siapa pun", () => {
  for (const m of LIBRARY.filter((m) => m.audience === "penghuni")) assert.ok(!forGroup(m.body).includes("{nama}"), m.key);
  assert.equal(forGroup("Halo Kak {nama}, air mati"), "Halo semua, air mati");
  assert.match("https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv", GROUP_LINK);
  assert.doesNotMatch("https://evil.example/chat.whatsapp.com/AbCdEfGhIjKl", GROUP_LINK);
});

test("perubahan yang disimpan memakai isian lagi, bukan data satu orang", () => {
  const body = "Halo Kak {nama}, kamar {kamar} di {kos}.", v = { nama: "Rina", kamar: "2-1", kos: "Kos Melati" };
  assert.equal(unfill("Hai Kak Rina! Kamar 2-1 di Kos Melati ya.", body, v), "Hai Kak {nama}! Kamar {kamar} di {kos} ya.");
  assert.equal(unfill("Halo Kak, kamar 2-1 siap", body, { kamar: "2-1" }), "Halo Kak {nama}, kamar {kamar} siap");
});

test("calon yang belum balas: nama kos sendiri, dan kontrakan tidak disebut kos", () => {
  const body = (house) => listMessages([], house).find((m) => m.key === "belum_balas").body;
  assert.equal(fillBody(body(false), { nama: "Rina", kos: "Kos Melati" }), "Halo Kak Rina, soal kamar di Kos Melati kemarin, masih cari kos atau sudah dapat? 😊");
  assert.equal(fillBody(body(true), { nama: "Rina", kos: "Griya Melati" }), "Halo Kak Rina, soal rumah di Griya Melati kemarin, masih cari kontrakan atau sudah dapat? 😊");
});
