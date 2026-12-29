// The kind of work guessed from a task's title. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { guessJob } from "../src/lib/task-jobs.ts";

test("jenis tugas ditebak dari judulnya; kata pertama yang cocok menang", () => {
  const all = {
    clean: ["Bersihkan dapur", "Membersihkan AC", "Buang sampah", "Siapkan kamar 2-1", "Ganti sprei", "Clean the kitchen", "Sapu halaman"],
    money: ["Bayar listrik", "Bayar servis AC", "Tagih sewa kamar 1-2", "Beli token listrik", "Setor uang ke bank", "Pay the water bill"],
    home: ["Cek CCTV", "Gandakan kunci depan", "Tutup gerbang jam 10", "Cek alat pemadam", "Isi galon"],
    repair: ["Servis AC", "Perbaiki gerbang", "Ganti lampu lorong", "Keran bocor", "Wastafel mampet", "Fix the tap", "Kuras toren"],
  };
  for (const [job, titles] of Object.entries(all)) for (const x of titles) assert.equal(guessJob(x), job, x);
  for (const x of ["", "Rapat", "Telepon Pak RT", "Acara tahun baru", "Pacar penghuni datang"]) assert.equal(guessJob(x), null, x);
});
