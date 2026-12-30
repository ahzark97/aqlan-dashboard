// Kontrakan wording and the common items. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { houseWords } from "../src/lib/i18n-shared.ts";

test("isian {kamar} tidak ikut berubah menjadi {rumah}", () => {
  assert.equal(houseWords("kontrak sewa kamar {kamar} di {kos}, kamar mandi"), "kontrak sewa rumah {kamar} di {kos}, kamar mandi");
  assert.equal(houseWords("sesuai aturan kos"), "sesuai aturan kontrakan");
  assert.equal(houseWords("Pilih kamarnya. Kamarnya kosong, kamar mandinya baru"), "Pilih rumahnya. Rumahnya kosong, kamar mandinya baru");
});
