import { houseWords } from "@/lib/i18n-shared";
import { blockLetter } from "@/lib/room-code";

// Ready-made WhatsApp messages the owner sends by hand (menu Pesan & email):
// to someone who asks about a room ("calon") and to people who live there
// ("penghuni"). The messages behind a button, such as a bill reminder, are in
// templates.ts. In Indonesian, like every message Kozin writes.
export type Audience = "calon" | "penghuni";
export type FillKey =
  | "nama" | "kamar" | "tanggal" | "jam" | "catatan"
  | "kos" | "alamat" | "maps" | "harga" | "kamar_kosong" | "fasilitas" | "aturan" | "aturan_tamu" | "syarat" | "rekening" | "dp" | "deposit" | "tarif_tamu" | "penjaga" | "no_penjaga"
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
  aturan_tamu: { id: "Aturan tamu di tata tertib", en: "Guest rule in the house rules", where: "/pengaturan?tab=kos#s-contract" },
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
  calon: { info: ["Info kos", "About the kos"], tanya: ["Sering ditanya", "Often asked"], survei: ["Survei", "Visits"], booking: ["Booking", "Booking"], tolak: ["Menolak", "Saying no"] },
  penghuni: { baru: ["Baru masuk", "Just moved in"], kabar: ["Info", "Notices"], bantuan: ["Bantuan", "Help"], aturan: ["Aturan", "Rules"], sewa: ["Lanjut & keluar", "Renew & leave"] },
};
const IN: Record<string, string> = {
  info: "perkenalan info_lengkap harga fasilitas lokasi foto",
  tanya: "tamu_calon parkir video_call nego tanya_dulu",
  survei: "survei survei_besok hari_survei tindak_lanjut belum_balas",
  booking: "simpan dp syarat foto_ulang tata_tertib konfirmasi",
  tolak: "penuh tidak_cocok",
  baru: "pindahan selamat_datang wifi gerbang penjaga grup",
  kabar: "air_listrik masuk_kamar harga_naik aturan_baru libur hari_raya",
  bantuan: "keluhan keluhan_selesai barang_menyusul saya_cek token token_isi",
  aturan: "tamu kamar_harian sehari_hari berisik kebersihan",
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
  m("calon", "perkenalan", "Balasan pertama", "First reply", "Halo Kak {nama}, terima kasih sudah tanya {kos} 😊\n\n🏠 Kamar kosong: {kamar_kosong}\n💰 Sewa: {harga}\n📍 {alamat}\n\nBoleh tahu rencana masuk tanggal berapa, dan untuk berapa orang? Saya kirim foto kamarnya, atau langsung jadwalkan survei juga bisa."),
  m("calon", "info_lengkap", "Info lengkap sekali kirim", "Everything in one message", "Halo Kak {nama}, ini info lengkap {kos} 🏡\n\n💰 Sewa: {harga}\n🚪 Kamar kosong: {kamar_kosong}\n🔒 Deposit: {deposit}, kembali saat keluar\n\n✨ Fasilitas\n{fasilitas}\n\n📍 {alamat}\n{maps}\n\nMau survei hari apa, Kak?"),
  m("calon", "harga", "Harga dan kamar kosong", "Prices and empty rooms", "Halo Kak {nama}, ini info terbaru {kos}:\n\n💰 Sewa: {harga}\n🚪 Kamar kosong: {kamar_kosong}\n🔑 DP untuk mengunci kamar: {dp}, masuk ke sewa pertama\n🔒 Deposit: {deposit}, kembali saat keluar\n\nAda yang mau ditanyakan?"),
  m("calon", "fasilitas", "Fasilitas", "Facilities", "Halo Kak {nama}, fasilitas {kos}:\n\n{fasilitas}\n\nMau lihat langsung? Bisa saya jadwalkan surveinya 😊"),
  m("calon", "lokasi", "Lokasi kos", "Location", "Halo Kak {nama}, ini lokasi {kos}:\n📍 {alamat}\n{maps}\n\nKalau naik ojek atau taksi online, titiknya bisa pakai alamat di atas. Kabari saat berangkat ya, supaya ada yang menyambut."),
  m("calon", "foto", "Kirim foto kos", "Send photos", "Halo Kak {nama}, ini foto kamar {kamar} di {kos} ya 📸\n\n💰 Sewa: {harga}\n\nKalau cocok, mau survei hari apa?"),
  m("calon", "tamu_calon", "Aturan tamu dan jam berkunjung", "Visitors and visiting hours", "Halo Kak {nama}, soal tamu di {kos}:\n\n👋 Berkunjung: {catatan}\n🌙 Menginap: {tarif_tamu}, kabari dulu sebelumnya\n📋 Aturan: {aturan_tamu}\n\nAda yang mau dipastikan lagi? 😊"),
  m("calon", "parkir", "Parkir motor dan mobil", "Parking", "Halo Kak {nama}, soal parkir di {kos}: {catatan}.\n\nUntuk menurunkan barang saat pindahan, kabari jamnya dulu ya, supaya kami bantu carikan tempat berhenti."),
  m("calon", "video_call", "Tawarkan video call kamar", "Offer a video call", "Halo Kak {nama}, kalau belum sempat datang, kamarnya bisa dilihat lewat video call 📱\n\n🗓️ {tanggal}, jam {jam}\n\nJamnya cocok? Kalau tidak, kabari jam lain yang bisa ya."),
  m("calon", "nego", "Menjawab tawaran harga", "Answer to a lower offer", "Halo Kak {nama}, terima kasih tawarannya 🙏 Harga sewanya {harga}, sudah termasuk fasilitas yang saya kirim.\n\nYang bisa saya bantu: {catatan}.\n\nBagaimana, cocok?"),
  m("calon", "tanya_dulu", "Saya tanyakan dulu", "Let me check", "Halo Kak {nama}, pertanyaannya saya pastikan dulu ya, supaya jawabannya tidak salah. Saya kabari paling lambat {tanggal}, jam {jam} 🙏"),
  m("calon", "survei", "Jadwalkan survei", "Schedule a visit", "Halo Kak {nama}, surveinya saya jadwalkan ya:\n🗓️ {tanggal}, jam {jam}\n📍 {alamat}\n{maps}\n\nNanti ditemani {penjaga} ({no_penjaga}). Mohon kabari saat berangkat, dan kalau perlu ganti jam. Sampai ketemu!"),
  m("calon", "survei_besok", "Ingatkan jadwal survei", "Visit reminder", "Halo Kak {nama}, mengingatkan survei {kos} {tanggal} jam {jam} ya. Masih jadi? Kalau perlu ganti jam, kabari saja 😊"),
  m("calon", "hari_survei", "Di hari survei: arah dan kontak", "On the day: directions", "Halo Kak {nama}, kamarnya siap dilihat hari ini ya 😊\n📍 {alamat}\n{maps}\n\nYang menemani: {penjaga} ({no_penjaga}). Kalau sudah dekat atau bingung arahnya, telepon saja. Kalau tidak diangkat, kabari saya di sini."),
  m("calon", "tindak_lanjut", "Tanya kabar setelah survei", "Follow up after a visit", "Halo Kak {nama}, terima kasih sudah datang survei. Bagaimana kamarnya, cocok?\n\nKamar {kamar} masih kosong. Kalau mau, bisa dikunci dengan DP {dp}, lalu tentukan tanggal masuknya. Ada yang masih mau ditanyakan? 😊"),
  m("calon", "belum_balas", "Calon yang belum membalas", "Prospect who went quiet", "Halo Kak {nama}, soal kamar di {kos} kemarin, masih cari kos atau sudah dapat? 😊"),
  m("calon", "simpan", "Kamar disimpan sampai tanggal", "Room held until a date", "Halo Kak {nama}, kamar {kamar} saya simpan sampai {tanggal} ya. Setelah itu saya tawarkan ke yang lain.\n\nKalau sudah cocok, bisa langsung dikunci dengan DP {dp}. Rencana masuk tanggal berapa? 🙏"),
  m("calon", "syarat", "Dokumen yang perlu dikirim", "Documents to send", "Halo Kak {nama}, untuk data penghuni mohon kirim foto:\n{syarat}\n\nPastikan tulisannya terbaca, tidak buram, dan keempat sudutnya terlihat. Fotonya hanya disimpan untuk data kos dan tidak dibagikan. Terima kasih 🙏"),
  m("calon", "foto_ulang", "Minta foto dokumen ulang", "Ask for a clearer photo", "Halo Kak {nama}, terima kasih fotonya. Maaf merepotkan, {catatan} belum terbaca jelas. Boleh difoto ulang di tempat terang, tanpa pantulan, dan keempat sudutnya terlihat? 🙏"),
  m("calon", "tata_tertib", "Tata tertib", "House rules", "Halo Kak {nama}, ini tata tertib {kos}, mohon dibaca dulu ya:\n\n{aturan}\n\nKalau sudah setuju, balas \"setuju\" 😊"),
  m("calon", "dp", "Minta DP dan rekening", "Ask for the down payment", "Halo Kak {nama}, untuk mengunci kamar {kamar}, mohon transfer DP {dp} ke:\n{rekening}\n\nSetelah transfer, kirim ke sini ya:\n1. Bukti transfer\n2. Nama lengkap\n3. Tanggal masuk\n\nDP masuk ke sewa pertama, dan hangus kalau batal. Terima kasih 🙏"),
  m("calon", "konfirmasi", "Konfirmasi tanggal check-in", "Confirm the move-in date", "Halo Kak {nama}, kamar {kamar} kami siapkan untuk:\n🗓️ {tanggal}, jam {jam}\n📍 {alamat}\n\nSebelum masuk, mohon:\n1. Lunasi sisa sewa dan deposit {deposit} ke:\n{rekening}\n2. Kirim dokumennya:\n{syarat}\n3. Baca tata tertib yang saya kirim\n\nKunci diserahkan {penjaga} ({no_penjaga}) saat Kakak datang. Kalau jamnya berubah, kabari ya. Sampai ketemu!"),
  m("calon", "penuh", "Kamar sedang penuh", "Fully booked", "Halo Kak {nama}, terima kasih sudah tanya {kos}. Sekarang kamarnya penuh. Mau saya kabari kalau ada yang kosong? 😊"),
  m("calon", "tidak_cocok", "Menolak dengan sopan", "Decline politely", "Halo Kak {nama}, terima kasih sudah tertarik dengan {kos}. Mohon maaf, kali ini belum bisa kami terima. Semoga segera dapat tempat yang cocok 🙏"),

  m("penghuni", "pindahan", "Hari pindahan", "Moving day", "Halo Kak {nama}, pindahan ke kamar {kamar} saya catat {tanggal}, jam {jam}.\n\n🙋 Yang menunggu: {penjaga} ({no_penjaga})\n🚗 Bongkar barang: {catatan}\n\nMau titip barang lebih dulu? Boleh, kabari jamnya. Mohon beri tahu saat berangkat ya."),
  m("penghuni", "selamat_datang", "Selamat datang", "Welcome", "Selamat datang di {kos}, Kak {nama}! 🎉\n\n🚪 Kamar: {kamar}\n📶 WiFi: {wifi}\n🔑 Kode gerbang: {kode_gerbang}\n🙋 Penjaga: {penjaga} ({no_penjaga})\n\nMohon cek dulu isi kamar: AC dan remotnya, lampu, keran, kunci. Kalau ada yang kurang atau rusak, kabari hari ini juga ya. Kode dan WiFi jangan dibagikan. Semoga betah 😊"),
  m("penghuni", "grup", "Undang ke grup", "Invite to the group", "Halo Kak {nama}, gabung ke grup WhatsApp {kos} ya, info penting saya kirim di sana:\n{grup}"),
  m("penghuni", "wifi", "Info WiFi", "WiFi details", "Halo Kak {nama}, ini WiFi {kos}:\n📶 {wifi}\n\nMohon tidak dibagikan ke luar ya 🙏"),
  m("penghuni", "gerbang", "Kode gerbang", "Gate code", "Halo Kak {nama}, kode gerbang {kos}: {kode_gerbang}\n\nMohon jangan dibagikan ke siapa pun, dan pastikan gerbang tertutup lagi. Kalau memakai gembok angka, acak lagi angkanya setelah dibuka maupun dikunci ya 🔒"),
  m("penghuni", "penjaga", "Kontak penjaga", "Caretaker's contact", "Halo Kak {nama}, untuk urusan kebersihan, keamanan, atau titip paket di {kos}, hubungi {penjaga} di {no_penjaga} ya 🙋\n\nKalau tidak diangkat, kabari saya."),
  m("penghuni", "air_listrik", "Air atau listrik mati", "Water or power is off", "Halo Kak {nama}, info dari {kos}: {catatan} pada {tanggal}, sekitar jam {jam}. Mohon siapkan cadangan dulu ya. Maaf atas ketidaknyamanannya 🙏"),
  m("penghuni", "masuk_kamar", "Izin masuk kamar", "Permission to enter the room", "Halo Kak {nama}, {tanggal} jam {jam} akan ada {catatan} di kamar {kamar}. Boleh kami masuk ditemani {penjaga}? Kalau kurang pas, kabari jam yang cocok ya 😊"),
  m("penghuni", "aturan_baru", "Perubahan aturan atau biaya", "New rule or fee", "Halo Kak {nama}, info dari {kos}: mulai {tanggal}, {catatan}.\n\nSebelum tanggal itu masih memakai aturan lama. Kalau ada pertanyaan, kabari saya ya. Terima kasih pengertiannya 🙏"),
  m("penghuni", "keluhan", "Keluhan diterima", "Complaint received", "Halo Kak {nama}, laporannya sudah saya terima: {catatan} di kamar {kamar}.\n\n🔧 Dicek: {tanggal}, jam {jam}\n\nBoleh kirim foto atau videonya supaya alatnya bisa disiapkan? Kalau ada air dekat listrik, jangan disentuh dan jauhi dulu, lalu langsung telepon ya. Maaf atas ketidaknyamanannya 🙏"),
  m("penghuni", "keluhan_selesai", "Perbaikan selesai", "Repair done", "Halo Kak {nama}, {catatan} di kamar {kamar} sudah selesai diperbaiki ✅\n\nMohon dicek ya. Kalau masih bermasalah, langsung kabari supaya kami perbaiki lagi."),
  m("penghuni", "barang_menyusul", "Barang kamar menyusul", "Item still to come", "Halo Kak {nama}, maaf, {catatan} untuk kamar {kamar} belum datang. Perkiraan sampai {tanggal}, dan langsung kami antar ke kamar.\n\nKalau sementara perlu pengganti, kabari ya 🙏"),
  m("penghuni", "saya_cek", "Saya cek dulu", "Let me look into it", "Halo Kak {nama}, pesannya sudah saya baca. Saya cek dulu dan kabari paling lambat {tanggal}, jam {jam} ya 🙏"),
  m("penghuni", "tamu", "Aturan tamu menginap", "Overnight guest rules", "Halo Kak {nama}, kalau ada tamu yang mau menginap, mohon kabari dulu ya. Biayanya {tarif_tamu}, dibayar sebelum menginap.\n\n📋 Aturan: {aturan_tamu}\n\nYang perlu dikirim:\n1. Nama dan nomor HP tamu\n2. Berapa orang\n3. Tanggal masuk dan keluar\n4. Bukti transfer\n\nSelama menginap, tamu mengikuti tata tertib, dan Kakak tetap penanggung jawab kamarnya. Terima kasih 🙏"),
  m("penghuni", "kamar_harian", "Kamar harian untuk keluarga atau teman", "A room by the day for family", "Halo Kak {nama}, untuk keluarga atau teman yang datang, pilihannya:\n\n1️⃣ Menginap di kamar Kakak: {tarif_tamu}\n2️⃣ Kamar terpisah: {catatan}\n\nMohon dibayar di muka ke:\n{rekening}\n\nMau yang mana, untuk berapa orang, dan tanggal berapa?"),
  m("penghuni", "sehari_hari", "Sampah, paket, dan laundry", "Rubbish, parcels and laundry", "Halo Kak {nama}, info sehari-hari di {kos}:\n\n🗑️ Sampah: ikat plastiknya, lalu buang ke tempat sampah besar\n📦 Paket saat Kakak pergi: titip ke {penjaga} ({no_penjaga}), kabari dulu\n🧺 Laundry, warung, dan galon: {catatan}\n\nAda yang mau ditanyakan? 😊"),
  m("penghuni", "berisik", "Teguran suara berisik", "Noise reminder", "Halo Kak {nama}, ada penghuni yang terganggu suara dari kamar {kamar}. Boleh tolong dikecilkan, terutama setelah jam 22.00? Terima kasih pengertiannya 🙏"),
  m("penghuni", "kebersihan", "Ingatkan kebersihan", "Tidiness reminder", "Halo Kak {nama}, mohon bantu jaga kebersihan {kos} ya: {catatan}. Terima kasih banyak 🙏"),
  m("penghuni", "token", "Token listrik hampir habis", "Electricity token is low", "Halo Kak {nama}, meteran listrik kamar {kamar} sudah berbunyi, tokennya hampir habis. Mohon segera diisi supaya listriknya tidak mati ya ⚡"),
  m("penghuni", "token_isi", "Cara isi token listrik", "How to top up electricity", "Halo Kak {nama}, untuk listrik kamar {kamar}:\n\n⚡ Meteran: {catatan}\n1. Beli token lewat aplikasi bank, e-wallet, atau minimarket\n2. Cek nomor meterannya sebelum bayar\n3. Masukkan 20 angka tokennya, lalu tekan Enter\n\nKalau gagal, kirim foto layar meterannya ke sini ya."),
  m("penghuni", "perpanjang", "Tanya perpanjang sewa", "Ask about renewing", "Halo Kak {nama}, sewa kamar {kamar} berlaku sampai {tanggal}. Mau lanjut?\n\nKalau lanjut, cukup balas \"lanjut\". Kalau mau pindah, mohon kabari dari sekarang, supaya deposit dan serah terima kuncinya bisa disiapkan 😊"),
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

// What the kos's own house rules say about guests, so it is written once. A
// rule headed "Tamu" wins; without one, every rule that mentions guests.
export function guestRule(rules: string): string {
  const points: string[] = [];
  let open = false;
  for (const raw of rules.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) open = false;
    else if (open && !/^(?:\d+[.)]|[-•*])\s/.test(line)) points[points.length - 1] += " " + line;
    else { points.push(line.replace(/^(?:\d+[.)]|[-•*])\s*/, "")); open = true; }
  }
  const headed = points.filter((p) => /^(?:aturan )?tamu\s*[.:]\s*\S/i.test(p));
  return (headed.length ? headed.map((p) => p.replace(/^[^.:]*[.:]\s*/, "")) : points.filter((p) => /\btamu\b|\bberkunjung\b|lawan jenis/i.test(p))).join(" ");
}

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
// is left out. So is an info line ("🔒 Deposit: {deposit}") when nothing in it
// is known. WiFi and the gate code stay visible: someone is waiting for those.
const LABEL = /^\p{Extended_Pictographic}/u;
export const fillBody = (body: string, values: Partial<Record<FillKey, string>>) => {
  const has = (k: string) => Boolean(values[k as FillKey]?.trim());
  return body
    .split("\n")
    .filter((line) => {
      const used = usedFills(line);
      if (!used.length || !(LABEL.test(line) || /^\{[a-z_]+\}$/.test(line))) return true;
      return used.some((k) => FILLS[k].ask || has(k) || (LABEL.test(line) && (k === "wifi" || k === "kode_gerbang")));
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
    return { ...x, title: house ? [houseWords(x.title[0]), houseWords(x.title[1], "en")] as [string, string] : x.title, body: s?.body ?? (house ? houseWords(x.body) : x.body), uses: s?.uses ?? 0, pinned: s?.pinned ?? false, own: false, changed: Boolean(s?.body) };
  });
  const own = saved.filter((s) => s.key.startsWith("own-") && s.title && s.body).map((s) => ({ key: s.key, audience: s.audience, title: [s.title!, s.title!] as [string, string], body: s.body!, uses: s.uses, pinned: s.pinned, own: true, changed: false }));
  return [...known, ...own].map((x, i) => ({ x, i })).sort((a, b) => Number(b.x.pinned) - Number(a.x.pinned) || b.x.uses - a.x.uses || a.i - b.i).map(({ x }) => x);
}
