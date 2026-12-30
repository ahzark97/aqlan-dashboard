// The receipt of a guest who rented by the day. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { createJiti } = createRequire(import.meta.url)("jiti");
const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/i, "$1").replace(/%20/g, " ");
const { dayFacts, dayLine, dayMessage, lastDay } = await createJiti(import.meta.url, { alias: { "@": root + "src" } }).import("../src/lib/day-receipt.ts");
const plain = (s) => s.replace(/\u00a0/g, " ");
const stay = { id: "x", guest_name: "Sari Contoh", people: 2, start_date: "2026-12-30", days: 3, rate: 200000, amount: 600000, paid_on: "2026-12-30", method: "transfer", cancelled_on: null, kept: false, room: "2-2" };

test("kwitansi harian: tanggal melewati tahun, rincian sama dengan jumlahnya", () => {
  assert.equal(lastDay("2026-12-30", 3), "2027-01-02");
  assert.deepEqual(dayFacts(stay), [["Kamar", "2-2"], ["Masuk", "30 Des 2026"], ["Keluar", "2 Jan 2027"], ["Jumlah tamu", "2 orang"]]);
  assert.equal(plain(dayLine(stay)), "Sewa harian, 3 hari x Rp 200.000");
});

test("dibatalkan tapi uangnya tetap: tertulis di kwitansi", () => {
  assert.deepEqual(dayFacts({ ...stay, cancelled_on: "2026-12-31", kept: true }).at(-1), ["Dibatalkan", "31 Des 2026, uang tidak kembali"]);
});

test("pesannya menyapa nama depan dan membuka chat tamunya", () => {
  const { text, chat } = dayMessage({ name: "Sari Contoh", whatsapp: "6281200000009", room: "2-2", from: "2026-12-30", days: 3, amount: 600000 });
  assert.equal(plain(text), "Halo Kak Sari, terima kasih. Pembayaran sewa harian kamar 2-2, 30 Des sampai 2 Jan (3 hari), sebesar Rp 600.000 sudah kami terima. Kwitansinya terlampir ya 🙏");
  assert.match(chat, /phone=6281200000009&text=/);
});
