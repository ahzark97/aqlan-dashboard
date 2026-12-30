// Times and amounts in WhatsApp messages. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { createJiti } = createRequire(import.meta.url)("jiti");
const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/i, "$1").replace(/%20/g, " ");
const { tidyNote, tidyTime } = await createJiti(import.meta.url, { alias: { "@": root + "src" } }).import("../src/lib/wa-format.ts");
const note = (s) => tidyNote(s).replace(/\u00a0/g, " ");

test("jam selalu 00.00", () => {
  for (const [a, b] of [["17", "17.00"], ["9", "09.00"], ["9:30", "09.30"], ["10.00", "10.00"], ["1730", "17.30"], ["5 sore", "17.00"], ["jam 7 malam", "19.00"], ["12 siang", "12.00"], ["12 malam", "00.00"], ["1 siang", "13.00"], ["11 siang", "11.00"], ["4-5 sore", "16.00-17.00"], ["10.00 - 12.00", "10.00 - 12.00"], ["sekitar 4 sore", "sekitar 16.00"], ["99", "99"], ["", ""]]) {
    assert.equal(tidyTime(a), b, a);
    assert.equal(tidyTime(b), b, "dua kali: " + b);
  }
});

test("uang selalu 10.000, nomor lain tidak disentuh", () => {
  for (const [a, b] of [["50000", "50.000"], ["70rb", "70.000"], ["1,5 jt", "1.500.000"], ["Rp50000", "Rp 50.000"], ["Rp1,600,000", "Rp 1.600.000"], ["Rp 200rb per hari", "Rp 200.000 per hari"], ["Rp50.000.", "Rp 50.000."], ["sampai jam 22:00", "sampai jam 22.00"], ["sampai jam 10 malam", "sampai jam 22.00"], ["buka 08:00-21:00", "buka 08.00-21.00"], ["2 malam untuk 3 orang", "2 malam untuk 3 orang"], ["akses 24 jam, 2 kunci", "akses 24 jam, 2 kunci"], ["0812-3450-0000", "0812-3450-0000"], ["021-5550000", "021-5550000"], ["meter 14012345000", "meter 14012345000"], ["nomor 5 dari kiri", "nomor 5 dari kiri"], ["tahun 2000", "tahun 2000"], ["kamar 2-1", "kamar 2-1"]]) {
    assert.equal(note(a), b, a);
    assert.equal(note(note(a)), b, "dua kali: " + a);
  }
});
