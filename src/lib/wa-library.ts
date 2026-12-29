import { houseWords } from "@/lib/i18n-shared";
import { blockLetter } from "@/lib/room-code";

// Ready-made WhatsApp messages the owner sends by hand (menu Pesan & email):
// to someone who asks about a room ("calon") and to people who live there
// ("penghuni"). The messages behind a button, such as a bill reminder, are in
// templates.ts. In Indonesian, like every message Kozin writes.
export type Audience = "calon" | "penghuni";
export type FillKey =
  | "nama" | "kamar" | "tanggal" | "jam" | "catatan"
  | "kos" | "alamat" | "maps" | "harga" | "kamar_kosong" | "fasilitas" | "aturan" | "syarat" | "rekening" | "dp" | "deposit" | "tarif_tamu" | "penjaga" | "no_penjaga"
  | "wifi" | "kode_gerbang" | "grup";

// ask: filled in per message; the rest comes from the kos's own data.
// where: the page that value is changed on.
export const FILLS: Record<FillKey, { id: string; en: string; ask?: boolean; where?: string; private?: boolean }> = {
  nama: { id: "Nama", en: "Name", ask: true },
  kamar: { id: "Kamar", en: "Room", ask: true },
  tanggal: { id: "Tanggal", en: "Date", ask: true },
  jam: { id: "Jam", en: "Time", ask: true },
  catatan: { id: "Keterangan", en: "Details", ask: true },
  kos: { id: "Nama kos", en: "Kos name", where: "/setup" },
  alamat: { id: "Alamat", en: "Address", where: "/setup" },
  maps: { id: "Tautan Google Maps", en: "Google Maps link", where: "/setup" },
  harga: { id: "Harga sewa", en: "Rent", where: "/pengaturan?tab=harga#s-rent" },
  kamar_kosong: { id: "Kamar kosong dan lantainya", en: "Empty rooms and floors", where: "/kamar" },
  fasilitas: { id: "Fasilitas", en: "Facilities", where: "/fasilitas" },
  aturan: { id: "Tata tertib", en: "House rules", where: "/pengaturan?tab=kos#s-contract" },
  syarat: { id: "Dokumen yang diminta", en: "Documents asked for", where: "/pengaturan?tab=kos" },
  rekening: { id: "Rekening", en: "Account", where: "/pengaturan?tab=harga#s-bank" },
  dp: { id: "DP booking", en: "Down payment", where: "/pengaturan?tab=harga#s-fees" },
  deposit: { id: "Deposit", en: "Deposit", where: "/pengaturan?tab=harga#s-fees" },
  tarif_tamu: { id: "Tarif tamu menginap", en: "Overnight guest price", where: "/pengaturan?tab=harga#s-fees" },
  penjaga: { id: "Nama penjaga", en: "Caretaker's name", where: "/pengaturan?tab=tim#s-commission" },
  no_penjaga: { id: "Nomor penjaga", en: "Caretaker's number", where: "/pengaturan?tab=tim#s-commission" },
  wifi: { id: "WiFi", en: "WiFi", private: true },
  kode_gerbang: { id: "Kode gerbang", en: "Gate code", private: true },
  grup: { id: "Tautan grup WhatsApp", en: "WhatsApp group link", private: true },
};
export const FILL_KEYS = Object.keys(FILLS) as FillKey[];
// WiFi and the gate code are for people who live there.
export const fillsFor = (a: Audience) => FILL_KEYS.filter((k) => a === "penghuni" || !FILLS[k].private);

// The tabs above the messages, in this order.
export const GROUPS: Record<Audience, Record<string, [string, string]>> = {
  calon: { info: ["Info kos", "About the kos"], survei: ["Survei", "Visits"], booking: ["Booking", "Booking"], tolak: ["Menolak", "Saying no"] },
  penghuni: { baru: ["Baru masuk", "Just moved in"], kabar: ["Info", "Notices"], aturan: ["Aturan", "Rules"], sewa: ["Lanjut & keluar", "Renew & leave"] },
};
const IN: Record<string, string> = {
  info: "perkenalan harga fasilitas lokasi foto",
  survei: "survei survei_besok tindak_lanjut belum_balas",
  booking: "syarat tata_tertib dp konfirmasi",
  tolak: "penuh tidak_cocok",
  baru: "selamat_datang wifi gerbang penjaga grup",
  kabar: "air_listrik masuk_kamar token harga_naik libur hari_raya",
  aturan: "tamu berisik kebersihan",
  sewa: "perpanjang keluar ulasan",
};
// The owner's own messages carry their group in the key ("own-booking-<id>");
// without one they get a tab of their own.
export const groupOfMessage = (key: string): string => {
  const own = /^own-([a-z]+)-/.exec(key)?.[1];
  if (own && own in IN) return own;
  return Object.keys(IN).find((g) => IN[g].split(" ").includes(key)) ?? "own";
};
export const ownKey = (id: string, audience: Audience, group: string): string => `own-${group in GROUPS[audience] ? group + "-" : ""}${id}`;

export type QuickMessage = { key: string; audience: Audience; title: [string, string]; body: string };
const m = (audience: Audience, key: string, id: string, en: string, body: string): QuickMessage => ({ key, audience, title: [id, en], body });

export const LIBRARY: QuickMessage[] = [
  m("calon", "perkenalan", "Balasan pertama", "First reply", "Halo Kak {nama}, terima kasih sudah tanya {kos} 😊\n\n🏠 Kamar kosong: {kamar_kosong}\n💰 Sewa: {harga}\n📍 {alamat}\n\nMau dikirim foto kamarnya, atau langsung jadwalkan survei?"),
  m("calon", "harga", "Harga dan kamar kosong", "Prices and empty rooms", "Halo Kak {nama}, ini info terbaru {kos}:\n\n💰 Sewa: {harga}\n🚪 Kamar kosong: {kamar_kosong}\n🔒 Deposit: {deposit}, kembali saat keluar\n\nAda yang mau ditanyakan?"),
  m("calon", "fasilitas", "Fasilitas", "Facilities", "Halo Kak {nama}, fasilitas {kos}:\n\n{fasilitas}\n\nMau lihat langsung? Bisa saya jadwalkan surveinya 😊"),
  m("calon", "lokasi", "Lokasi kos", "Location", "Halo Kak {nama}, ini lokasi {kos}:\n📍 {alamat}\n{maps}\n\nKabari kalau sudah dekat ya."),
  m("calon", "foto", "Kirim foto kos", "Send photos", "Halo Kak {nama}, ini foto kamar {kamar} di {kos} ya 📸\n\n💰 Sewa: {harga}\n\nKalau cocok, mau survei hari apa?"),
  m("calon", "survei", "Jadwalkan survei", "Schedule a visit", "Halo Kak {nama}, surveinya saya jadwalkan ya:\n🗓️ {tanggal}, jam {jam}\n📍 {alamat}\n{maps}\n\nNanti ditemani {penjaga} ({no_penjaga}). Sampai ketemu!"),
  m("calon", "survei_besok", "Ingatkan jadwal survei", "Visit reminder", "Halo Kak {nama}, mengingatkan survei {kos} {tanggal} jam {jam} ya. Masih jadi? Kalau perlu ganti jam, kabari saja 😊"),
  m("calon", "tindak_lanjut", "Tanya kabar setelah survei", "Follow up after a visit", "Halo Kak {nama}, bagaimana kamarnya kemarin, cocok? Kamar {kamar} masih kosong. Kalau mau, bisa dikunci dengan DP {dp} dulu 😊"),
  m("calon", "belum_balas", "Tanya yang belum balas", "Nudge someone who went quiet", "Halo Kak {nama}, soal kamar di {kos} kemarin, masih cari kos atau sudah dapat? 😊"),
  m("calon", "syarat", "Dokumen yang perlu dikirim", "Documents to send", "Halo Kak {nama}, untuk data penghuni mohon kirim foto:\n{syarat}\n\nFotonya hanya disimpan untuk data kos dan tidak dibagikan. Terima kasih 🙏"),
  m("calon", "tata_tertib", "Tata tertib", "House rules", "Halo Kak {nama}, ini tata tertib {kos}, mohon dibaca dulu ya:\n\n{aturan}\n\nKalau sudah setuju, balas \"setuju\" 😊"),
  m("calon", "dp", "Minta DP dan rekening", "Ask for the down payment", "Halo Kak {nama}, untuk mengunci kamar {kamar}, mohon transfer DP {dp} ke:\n{rekening}\n\nDP masuk ke sewa bulan pertama, dan hangus kalau batal. Kirim bukti transfernya ke sini ya 🙏"),
  m("calon", "konfirmasi", "Konfirmasi tanggal check-in", "Confirm the move-in date", "Halo Kak {nama}, kamar {kamar} sudah kami siapkan ✨\n🗓️ Check-in: {tanggal}, jam {jam}\n📍 {alamat}\n\nSebelum masuk, mohon lunasi sisa sewa dan deposit {deposit} ke:\n{rekening}\n\nSampai ketemu!"),
  m("calon", "penuh", "Kamar sedang penuh", "Fully booked", "Halo Kak {nama}, terima kasih sudah tanya {kos}. Sekarang kamarnya penuh. Mau saya kabari kalau ada yang kosong? 😊"),
  m("calon", "tidak_cocok", "Menolak dengan sopan", "Decline politely", "Halo Kak {nama}, terima kasih sudah tertarik dengan {kos}. Mohon maaf, kali ini belum bisa kami terima. Semoga segera dapat tempat yang cocok 🙏"),

  m("penghuni", "selamat_datang", "Selamat datang", "Welcome", "Selamat datang di {kos}, Kak {nama}! 🎉\n\n🚪 Kamar: {kamar}\n📶 WiFi: {wifi}\n🔑 Kode gerbang: {kode_gerbang}\n🙋 Penjaga: {penjaga} ({no_penjaga})\n\nAda yang kurang di kamar? Kabari saja. Semoga betah ya 😊"),
  m("penghuni", "grup", "Undang ke grup", "Invite to the group", "Halo Kak {nama}, gabung ke grup WhatsApp {kos} ya, info penting saya kirim di sana:\n{grup}"),
  m("penghuni", "wifi", "Info WiFi", "WiFi details", "Halo Kak {nama}, ini WiFi {kos}:\n📶 {wifi}\n\nMohon tidak dibagikan ke luar ya 🙏"),
  m("penghuni", "gerbang", "Kode gerbang", "Gate code", "Halo Kak {nama}, kode gerbang {kos}: {kode_gerbang}\n\nMohon jangan dibagikan ke siapa pun, dan pastikan gerbang tertutup lagi ya 🔒"),
  m("penghuni", "penjaga", "Kontak penjaga", "Caretaker's contact", "Halo Kak {nama}, kalau perlu bantuan di {kos}, hubungi {penjaga} di {no_penjaga} ya 🙋"),
  m("penghuni", "air_listrik", "Air atau listrik mati", "Water or power is off", "Halo Kak {nama}, info dari {kos}: {catatan} pada {tanggal}, sekitar jam {jam}. Mohon siapkan cadangan dulu ya. Maaf atas ketidaknyamanannya 🙏"),
  m("penghuni", "masuk_kamar", "Izin masuk kamar", "Permission to enter the room", "Halo Kak {nama}, {tanggal} jam {jam} akan ada {catatan} di kamar {kamar}. Boleh kami masuk ditemani {penjaga}? Kalau kurang pas, kabari jam yang cocok ya 😊"),
  m("penghuni", "tamu", "Aturan tamu menginap", "Overnight guest rules", "Halo Kak {nama}, kalau ada tamu yang mau menginap, mohon kabari dulu ya. Biayanya {tarif_tamu}, dibayar sebelum menginap. Terima kasih 🙏"),
  m("penghuni", "berisik", "Teguran suara berisik", "Noise reminder", "Halo Kak {nama}, ada penghuni yang terganggu suara dari kamar {kamar}. Boleh tolong dikecilkan, terutama setelah jam 22.00? Terima kasih pengertiannya 🙏"),
  m("penghuni", "kebersihan", "Ingatkan kebersihan", "Tidiness reminder", "Halo Kak {nama}, mohon bantu jaga kebersihan {kos} ya: {catatan}. Terima kasih banyak 🙏"),
  m("penghuni", "token", "Token listrik hampir habis", "Electricity token is low", "Halo Kak {nama}, meteran listrik kamar {kamar} sudah berbunyi, tokennya hampir habis. Mohon segera diisi supaya listriknya tidak mati ya ⚡"),
  m("penghuni", "perpanjang", "Tanya perpanjang sewa", "Ask about renewing", "Halo Kak {nama}, sewa kamar {kamar} berlaku sampai {tanggal}. Mau lanjut? Mohon kabari supaya kamarnya tidak kami tawarkan ke orang lain 😊"),
  m("penghuni", "harga_naik", "Perubahan harga sewa", "Rent change", "Halo Kak {nama}, mulai {tanggal} sewa kamar {kamar} menjadi {catatan}. Terima kasih sudah betah di {kos}. Kalau ada pertanyaan, kabari saya ya 🙏"),
  m("penghuni", "keluar", "Langkah sebelum keluar", "Before moving out", "Halo Kak {nama}, sebelum keluar dari kamar {kamar} tanggal {tanggal}, mohon:\n1. Kosongkan dan bersihkan kamar\n2. Lunasi tagihan yang tersisa\n3. Kembalikan semua kunci ke {penjaga}\n4. Kirim nomor rekening untuk pengembalian deposit\n\nTerima kasih 🙏"),
  m("penghuni", "ulasan", "Terima kasih dan minta ulasan", "Thanks, and a review", "Terima kasih sudah tinggal di {kos}, Kak {nama} 😊 Kalau berkenan, boleh tulis ulasan singkat di Google Maps? Sangat membantu kami.\n{maps}"),
  m("penghuni", "libur", "Libur panjang", "Long holiday", "Halo Kak {nama}, menjelang libur panjang mohon:\n🔌 Cabut colokan dan matikan AC\n🚿 Tutup keran air\n🔒 Kunci kamar dan jendela\n\nKabari kami kalau pulang lama ya. Selamat berlibur!"),
  m("penghuni", "hari_raya", "Ucapan hari raya", "Holiday greeting", "Halo Kak {nama}, keluarga besar {kos} mengucapkan {catatan} 🎉 Semoga sehat dan bahagia selalu."),
];

// One WiFi for everyone, and maybe one per floor. floor null = nobody chosen yet.
export type Wifi = { floor: number; name: string; password: string };
export function wifiText(general: { name: string; password: string }, more: Wifi[], floor: number | null, house = false): string {
  const one = (w: { name: string; password: string }) => w.name + (w.password ? `, kata sandi: ${w.password}` : "");
  const named = more.filter((w) => w.name);
  const here = named.find((w) => w.floor === floor);
  if (here) return one(here);
  if (floor !== null || !named.length) return general.name ? one(general) : "";
  return [...(general.name ? [`Umum: ${one(general)}`] : []), ...[...named].sort((a, b) => a.floor - b.floor).map((w) => `${house ? `Blok ${blockLetter(w.floor)}` : `Lantai ${w.floor}`}: ${one(w)}`)].join("\n");
}
// What the database or a form gives, checked.
export function readWifis(v: unknown): Wifi[] {
  if (!Array.isArray(v)) return [];
  const text = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
  const list = v.slice(0, 10).map((w) => ({ floor: Number(w?.floor), name: text(w?.name, 60), password: text(w?.password, 80) })).filter((w) => Number.isInteger(w.floor) && w.name);
  return list.filter((w, i) => list.findIndex((x) => x.floor === w.floor) === i);
}

export const PHOTO_MAX = 24;
export const GROUP_LINK = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]{10,60}$/;

// A message to a whole group greets everyone and names nobody.
export const forGroup = (body: string) => body.replace(/\b(Halo|Hai) Kak \{nama\}/g, "$1 semua").replace(/, Kak \{nama\}/g, "").replace(/Kak \{nama\}/g, "semua");

// The other way round from fillBody: the text as it was changed by hand, with
// what Kozin filled in turned back into fill-ins, so it can be kept.
export function unfill(text: string, body: string, values: Partial<Record<FillKey, string>>): string {
  let out = text;
  const used = usedFills(body).map((k) => [k, values[k]?.trim() ?? ""] as const);
  if (body.includes("Kak {nama}") && !values.nama?.trim()) out = out.replace(/\bKak(?=[,!.\s])/, "Kak {nama}");
  for (const [k, v] of used.filter(([, v]) => v.length > 1).sort((a, b) => b[1].length - a[1].length)) out = out.split(v).join(`{${k}}`);
  return out;
}

export const TOP = 6; // in "Sering dipakai"
export const BODY_MAX = 2000;

const TOKEN = /\{([a-z_]+)\}/g;
export const usedFills = (body: string): FillKey[] => [...new Set([...body.matchAll(TOKEN)].map((x) => x[1]))].filter((k): k is FillKey => k in FILLS);
export const wrongFills = (body: string, audience: Audience): string[] => {
  const ok = new Set<string>(fillsFor(audience));
  return [...new Set([...body.matchAll(/\{([^{}]*)\}/g)].map((x) => x[1]).filter((k) => !ok.has(k)))];
};
// What isn't known yet stays as "…", so a gap is easy to see.
// A line that is only a missing piece of the kos's own data (say, no map link)
// is left out.
export const fillBody = (body: string, values: Partial<Record<FillKey, string>>) => {
  const has = (k: string) => Boolean(values[k as FillKey]?.trim());
  return body
    .split("\n")
    .filter((line) => {
      const k = line.match(/^\{([a-z_]+)\}$/)?.[1];
      return !k || !(k in FILLS) || FILLS[k as FillKey].ask || has(k);
    })
    .join("\n")
    .replace(TOKEN, (all, k: string) => (k in FILLS ? values[k as FillKey]?.trim() || "…" : all));
};

export type SavedMessage = { key: string; audience: Audience; title: string | null; body: string | null; uses: number; pinned: boolean };
export type ListedMessage = QuickMessage & { uses: number; pinned: boolean; own: boolean; changed: boolean };

// The built-in ones with this kos's changes, and its own; starred first, then
// the most used, then the usual order.
export function listMessages(saved: SavedMessage[], house = false): ListedMessage[] {
  const by = new Map(saved.map((s) => [s.key, s]));
  const known = LIBRARY.map((x) => {
    const s = by.get(x.key);
    return { ...x, body: s?.body ?? (house ? houseWords(x.body) : x.body), uses: s?.uses ?? 0, pinned: s?.pinned ?? false, own: false, changed: Boolean(s?.body) };
  });
  const own = saved.filter((s) => s.key.startsWith("own-") && s.title && s.body).map((s) => ({ key: s.key, audience: s.audience, title: [s.title!, s.title!] as [string, string], body: s.body!, uses: s.uses, pinned: s.pinned, own: true, changed: false }));
  return [...known, ...own].map((x, i) => ({ x, i })).sort((a, b) => Number(b.x.pinned) - Number(a.x.pinned) || b.x.uses - a.x.uses || a.i - b.i).map(({ x }) => x);
}
