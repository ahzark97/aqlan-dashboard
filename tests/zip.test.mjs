// The ZIP file of the backup, read back with another program. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import { createRequire } from "node:module";

const { createJiti } = createRequire(import.meta.url)("jiti");
const { crc32, safeName, uniqueNames, zipParts } = await createJiti(import.meta.url).import("../src/lib/zip.ts");
const bytes = (s) => new Uint8Array(Buffer.from(s));

test("jumlah periksa sama dengan zlib", () => {
  for (const s of ["", "a", "Kos Melati", "x".repeat(5000)]) assert.equal(crc32(bytes(s)), zlib.crc32(s));
});

test("isi ZIP bisa dibaca kembali, termasuk nama dengan huruf khusus", () => {
  const files = [{ name: "kos.xlsx", data: bytes("excel") }, { name: "foto-kamar/1-1 Zoë.jpg", data: bytes("gambar") }, { name: "kosong.txt", data: bytes("") }];
  const zip = Buffer.concat(zipParts(files, new Date(2026, 11, 29, 8, 30, 10)));
  const end = zip.length - 22;
  assert.equal(zip.readUInt32LE(end), 0x06054b50); assert.equal(zip.readUInt16LE(end + 10), 3);
  let at = zip.readUInt32LE(end + 16);
  assert.equal(at + zip.readUInt32LE(end + 12), end);
  for (const f of files) {
    assert.equal(zip.readUInt32LE(at), 0x02014b50);
    const n = zip.readUInt16LE(at + 28), size = zip.readUInt32LE(at + 24), local = zip.readUInt32LE(at + 42);
    assert.equal(zip.subarray(at + 46, at + 46 + n).toString(), f.name);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    const data = zip.subarray(local + 30 + n, local + 30 + n + size);
    assert.deepEqual(new Uint8Array(data), f.data); assert.equal(zip.readUInt32LE(at + 16), zlib.crc32(data));
    at += 46 + n;
  }
});

test("nama berkas aman dan tidak ada yang kembar", () => {
  assert.equal(safeName('../a:b?/..\\c.jpg'), "berkas/a b/c.jpg");
  assert.deepEqual(uniqueNames(["a/Rina.jpg", "a/rina.jpg", "a/Rina.jpg", "b/Rina"]), ["a/Rina.jpg", "a/rina (2).jpg", "a/Rina (3).jpg", "b/Rina"]);
});
