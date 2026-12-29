// Reading an owner's own list: made-up files the way owners keep them.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import writeXlsxFile from "write-excel-file/node";
import { zipSync, strToU8 } from "fflate";

const jiti = createRequire(import.meta.url)("jiti").createJiti(import.meta.url);
const { readFile, readText } = await jiti.import("../src/lib/import/read.ts");
const T = await jiti.import("../src/lib/import/tenants.ts");
const ctx = (o = {}) => ({ today: "2026-12-29", house: false, rooms: [{ code: "1-1", free: true }, { code: "1-2", free: false }], roomsLeft: null, types: ["campur"], rent: { single: 1500000, putra: null, couple: 2200000 }, months: 1, ...o });
const check = (rows, o) => { const l = T.guessLayout(rows, !!o?.house); return { layout: l, ...T.checkRows(T.toValues(rows, l), ctx(o)) }; };

test("Excel sungguhan: judul di atas, tanggal dan angka asli, baris total diabaikan", async () => {
  const cell = (v, format) => (v == null ? null : { value: v, type: v.constructor, ...(format ? { format } : {}) });
  const data = [
    [cell("Data penghuni Kos Melati & Co")], [],
    ["No", "Nama Lengkap", "No. HP", "No Kamar", "Tgl Masuk", "Harga / bulan", "Deposit", "Status"].map((v) => cell(v)),
    [cell(1), cell("Rina <Contoh>"), cell(81200000001), cell("1.1"), cell(new Date("2026-03-17T00:00:00Z"), "dd/mm/yyyy"), cell(1500000), cell(500000), cell("Lunas")],
    [cell(2), cell("Budi Contoh"), cell("0812-0000-0002"), cell("201"), cell("5 Agustus 2026"), cell("Rp 1,4 jt"), null, cell("belum bayar")],
    [cell("Total"), null, null, null, null, cell(2900000)],
  ];
  const file = new Uint8Array(await writeXlsxFile([{ sheet: "Penghuni", data }]).toBuffer());
  const [sheet] = readFile(file);
  assert.equal(sheet.name, "Penghuni");
  const { layout, rows, newRooms } = check(sheet.rows);
  assert.equal(layout.head, 2);
  assert.deepEqual(rows.map((r) => r.problems), [[], []]);
  assert.deepEqual(rows.map(({ ready: r, line }) => [line, r.name, r.whatsapp, r.room, r.start, r.rent, r.deposit, r.unpaid]), [
    [4, "Rina <Contoh>", "6281200000001", "1-1", "2026-03-17", 1500000, 500000, false],
    [5, "Budi Contoh", "6281200000002", "201", "2026-08-05", 1400000, 0, true]]);
  assert.deepEqual(newRooms, [{ code: "201", floor: 2 }]);
});

test("CSV titik koma, tanda kutip, dan tempelan dari Google Sheets", () => {
  const [a] = readText('sep=;\r\nNama;HP;Kamar;Masuk;Sewa\r\n"Sari; Dewi";0812 0000 0003;A1;1/2/2026;"1.500.000,00"\r\n');
  assert.deepEqual(a.rows[1], ["Sari; Dewi", "0812 0000 0003", "A1", "1/2/2026", "1.500.000,00"]);
  const r = check(a.rows).rows[0].ready;
  assert.equal(r.start, "2026-02-01"); assert.equal(r.rent, 1500000);
  assert.equal(check(readText("Nama\tWA\tKamar\tMasuk\nRina\t81200000001\t1-1\t2026-01-05")[0].rows).rows[0].ready.rent, 1500000, "harga dari daftar harga");
});

test("berkas yang bukan tabel ditolak dengan alasannya", () => {
  const why = (b) => { try { readFile(b); } catch (e) { return e.why; } };
  assert.equal(why(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1, 2])), "old-xls");
  assert.equal(why(zipSync({ "word/document.xml": strToU8("<a/>") })), "not-table");
  assert.equal(why(strToU8("%PDF-1.7")), "not-table");
  assert.equal(why(new Uint8Array(5 * 1024 * 1024 + 1)), "too-big");
});

test("tanggal, uang, dan status seperti orang menulisnya", () => {
  for (const [a, b] of [["17/03/2026", "2026-03-17"], ["3-4-26", "2026-04-03"], ["12/25/2026", "2026-12-25"], ["46098", "2026-03-17"], ["17 mei 2026", "2026-05-17"], ["1-Oct-26", "2026-10-01"], ["31/02/2026", null], ["17", null], ["tgl 5", null], ["2026-03-17 00:00:00", "2026-03-17"]]) assert.equal(T.toDate(a), b, a);
  for (const [a, b] of [["Rp1.500.000", 1500000], ["1,5jt", 1500000], ["850rb", 850000], ["1500000,00", 1500000], ["1.500.000,-", 1500000], ["1,500,000.00", 1500000], ["1.500.000/bulan", 1500000], ["gratis", null]]) assert.equal(T.toMoney(a), b, a);
  for (const [a, b] of [["Belum lunas", true], ["LUNAS", false], ["transfer", null]]) assert.equal(T.toUnpaid(a), b, a);
  for (const [a, b] of [["P", "female"], ["Laki-laki", "male"], ["Pasutri", "couple"], ["?", null]]) assert.equal(T.toWho(a), b, a);
});

test("nama kolom: yang paling tepat menang, kolom yang bukan status dilepas", () => {
  const { columns } = T.guessLayout([["Nama", "Nomor Kamar", "No HP", "No HP Darurat", "Tanggal Masuk", "Tanggal Keluar", "Cara Bayar"], ["Rina", "1-1", "0812", "0813", "1/1/2026", "", "transfer"]], false);
  assert.deepEqual(columns, ["name", "room", "whatsapp", "contact_phone", "start", "end", null]);
});

test("masalah disebut per baris: kamar terisi, kamar ganda, sudah keluar, batas paket", () => {
  const rows = [["Nama", "HP", "Kamar", "Masuk", "Sewa", "Keluar"],
    ["Ani", "081200000001", "1-2", "1/1/2026", "1jt", ""], ["Beta", "081200000002", "1-1", "1/1/2026", "1jt", ""], ["Cici", "081200000003", "1-1", "1/1/2026", "1jt", ""],
    ["Dina", "081200000004", "9-1", "1/1/2020", "1jt", "1/2/2021"], ["Eka", "12", "9-2", "1/1/2027", "1500", ""], ["Fitri", "081200000006", "9-3", "1/1/2026", "1jt", ""], ["Gita", "081200000007", "9-4", "1/1/2026", "1jt", ""]];
  const { rows: r, newRooms } = check(rows, { roomsLeft: 1 });
  assert.deepEqual(r.map((x) => x.problems.map((p) => p.field)), [["room"], [], ["room"], ["end"], ["whatsapp", "start", "rent"], [], ["room"]]);
  assert.match(r[2].problems[0].text[0], /baris 3/); assert.equal(r[3].left, true);
  assert.deepEqual(newRooms, [{ code: "9-3", floor: 9 }]);
});

test("jenis kos dan pasutri", () => {
  const rows = [["Nama", "HP", "Kamar", "Masuk", "Sewa", "Jenis kelamin", "Nama suami"], ["Ani", "081200000001", "1-1", "1/1/2026", "", "", ""], ["Budi", "081200000002", "2-1", "1/1/2026", "1jt", "L", ""], ["Sari", "081200000003", "2-2", "1/1/2026", "", "", "Joko"]];
  const { rows: r } = check(rows, { types: ["putri"] });
  assert.equal(r[0].ready.gender, "female");
  assert.deepEqual(r.slice(1).map((x) => x.problems[0].field), ["gender", "gender"]);
  const ok = check(rows, { types: ["campur", "pasutri"] }).rows[2].ready;
  assert.equal(ok.husband, "Joko"); assert.equal(ok.rent, 2200000);
});

test("kontrakan: masa sewa dan baris rumah", () => {
  const rows = [["Penyewa", "WA", "Rumah", "Mulai", "Harga sewa", "Lama sewa", "Jumlah orang"], ["Pak Joko", "081200000001", "Blok B2", "1/7/2026", "24jt", "1 tahun", "4"]];
  const { rows: [r], newRooms } = check(rows, { house: true });
  assert.deepEqual([r.ready.room, r.ready.months, r.ready.household, r.ready.rent], ["B2", 12, 4, 24000000]);
  assert.deepEqual(newRooms, [{ code: "B2", floor: 2 }]);
});

// ---- the other lists
const { KINDS, kindOf } = await jiti.import("../src/lib/import/kinds.ts");
const read = (id, rows, o) => { const k = KINDS[id], l = k.layout(rows, false); return { l, ...k.check(k.values(rows, l), ctx(o)) }; };

test("penghuni lama: masih tinggal disisihkan, tanggal bertabrakan disebut, kamar harus ada", () => {
  const stays = [{ room: "1-1", start: "2026-01-01", end: null }];
  const { rows: r } = read("past", [["Nama", "No HP", "Kamar", "Tgl Masuk", "Tgl Keluar", "Status"],
    ["Ani", "081200000001", "1-1", "1/1/2025", "1/7/2025", "x"], ["Bela", "081200000002", "1.1", "1/6/2025", "1/9/2025", ""], ["Cici", "081200000003", "1-1", "1/2/2026", "1/3/2026", ""],
    ["Dina", "081200000004", "1-2", "1/2/2026", "", ""], ["Eka", "081200000005", "9-9", "1/1/2025", "1/2/2025", ""], ["Fia", "081200000006", "1-2", "1/2/2025", "1/1/2025", ""]], { stays });
  assert.deepEqual(r.map((x) => x.problems.map((p) => p.field)), [[], ["room"], ["room"], [], ["room"], ["end"]]);
  assert.match(r[1].problems[0].text[0], /baris 2/); assert.match(r[2].problems[0].text[0], /orang lain/); assert.ok(r[3].aside);
  assert.equal(r[0].ready.rent, 1500000);
  assert.equal(read("past", [["Nama", "HP", "Kamar", "Masuk", "Keluar"], ["Ani", "081200000001", "1-1", "1/1/2025", "1/1/2026"]], { stays }).rows[0].problems.length, 0, "keluar di hari penghuni berikutnya masuk");
});

test("biaya: jenis dikenali dari kata-katanya, yang sudah ada tidak dobel", () => {
  const categories = [["Listrik gedung", "listrik_gedung"], ["Air PAM", "air_pam"], ["Gaji Pak Min", "gaji_penjaga"], ["Perawatan gedung", "perawatan"], ["Lainnya", "lainnya"]].map(([name, builtin]) => ({ name, builtin }));
  const { l, rows: r, made } = read("costs", [["PENGELUARAN 2026"], ["Tanggal", "Keterangan", "Kategori", "Jumlah"],
    ["1/12/2026", "Token PLN", "", "Rp 500.000"], ["2/12/2026", "Pak Min", "gaji", "1,5jt"], ["3/12/2026", "Galon", "Air minum", "-20000"], ["4/12/2026", "Satpam", "Keamanan", "300000"], ["5/12/2026", "Ronda", "keamanan", "50000"],
    ["6/12/2026", "Ember", "", "(35.000)"], ["7/1/2027", "Sewa", "", "1000"], ["8/12/2026", "WiFi", "Internet", "350000"], ["Total", "", "", "2.000.000"]], { categories, costs: ["2026-12-08|350000|wifi"] });
  assert.deepEqual(l.columns, ["date", "name", "category", "amount"]);
  assert.deepEqual(r.map((x) => x.ready && [x.ready.category, x.ready.amount]), [["Listrik gedung", 500000], ["Gaji Pak Min", 1500000], ["Air minum", 20000], ["Keamanan", 300000], ["Keamanan", 50000], ["Lainnya", 35000], null, null]);
  assert.equal(r[6].problems[0].field, "date"); assert.match(r[7].aside[0], /sudah ada/);
  assert.deepEqual(made.other, ["Air minum", "Keamanan"]);
});

test("barang: kamar atau tempat, jenis yang sama tidak dibuat dua kali", () => {
  const { rows: r, made } = read("items", [["Nama Barang", "Lokasi", "Jumlah", "Kondisi", "Harga"],
    ["kasur", "Kamar 1-1", "", "Baik", "900rb"], ["Water dispenser", "Dapur", "2", "rusak", ""], ["Palu", "Lantai 2", "1", "aneh", ""], ["Lemari", "kamar 9-9", "", "", ""], ["AC", "1-2", "", "", ""], ["Kursi", "Teras", "99", "", ""]],
    { types: ["Kasur", "AC"], items: ["ac|1-2"], common: [{ name: "Dispenser", en: "Water dispenser" }] });
  assert.deepEqual(r.slice(0, 3).map(({ ready: x }) => [x.item, x.item_en, x.room, x.place, x.quantity, x.condition, x.price]), [["Kasur", null, "1-1", null, 1, "tersedia", 900000], ["Dispenser", "Water dispenser", null, "Dapur", 2, "perlu_perbaikan", null], ["Palu", null, null, "Lantai 2", 1, "tersedia", null]]);
  assert.match(r[2].notes[0][0], /aneh/); assert.equal(r[3].problems[0].field, "room"); assert.ok(r[4].aside); assert.equal(r[5].problems[0].field, "quantity");
  assert.deepEqual(made.other, ["Dispenser", "Palu"]);
  assert.equal(kindOf("biaya").id, "costs"); assert.equal(kindOf("ngawur").id, "tenants");
});
