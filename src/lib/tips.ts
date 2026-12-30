// Features introduce themselves (docs/TIPS-SPEC.md): each tip has a trigger, in
// what has happened in this kos, and points at the menu the feature lives in.
// Pure, so the choice can be tested (tests/tips.test.mjs). The first that fits wins.
type Words = [string, string]; // Indonesian, English

// Not a tip: the popup at the end of a trial (trial-offer.tsx). It is
// remembered in the same list.
export const TRIAL_OFFER = "trial-offer";

export type TipFacts = {
  seen: string[]; rested: boolean; // rested: the last tip was closed yesterday or earlier
  units: number; living: number; staff: number; imported: string[]; costs: boolean; items: boolean;
  no_id: number; no_id_room: string | null; paid: boolean; late: number; wording: boolean; signature: boolean; second_step: boolean;
  tasks: boolean; late_fee: boolean; late_tenants: number; contracts: boolean; new_room: string | null; // since 0093
  day_rent: boolean; // rooms by the day are on, or it is a kontrakan (0095)
  jobs: boolean; // the owner said who does which work (0096)
  given: boolean; // a task was given to one person (0094)
  one_property?: boolean; // may add another property and hasn't (0099)
};
export type Tip = { key: string; menu: string; href: string; title: Words; body: Words; go: Words };
type Rule = Omit<Tip, "href"> & { href: string | ((f: TipFacts) => string); pro?: true; phone?: true; when: (f: TipFacts) => boolean };

const fewTenants = (f: TipFacts) => f.living * 2 <= f.units || f.units === 0;
export const TIPS: Rule[] = [
  { key: "import", menu: "/pengaturan", href: "/pengaturan/impor", when: (f) => !f.imported.includes("tenants") && fewTenants(f),
    title: ["Penghuni sudah ada di Excel?", "Tenants already in Excel?"], body: ["Impor sekaligus, tidak perlu diketik satu-satu.", "Import them in one go, no typing one by one."], go: ["Impor data", "Import data"] },
  { key: "id-photos", menu: "/kamar", href: (f) => `/kamar/${f.no_id_room}`, when: (f) => f.no_id > 0 && !!f.no_id_room,
    title: ["Foto KTP masih kosong", "ID photos are still missing"], body: ["Foto tidak ikut dari file impor. Buka kamarnya, lalu unggah.", "Photos don't come with an imported file. Open the room and upload them."], go: ["Mulai dari satu kamar", "Start with one room"] },
  { key: "tasks", menu: "/tugas", href: "/tugas", pro: true, when: (f) => f.staff > 0 && f.tasks === false,
    title: ["Beri tugas pertama ke staf Anda", "Give your staff their first task"], body: ["Sekali atau rutin, lengkap dengan foto hasil kerjanya.", "Once or repeating, with a photo of the result."], go: ["Buat tugas", "Add a task"] },
  { key: "one-person", menu: "/tugas", href: "/tugas", pro: true, when: (f) => f.staff >= 2 && f.tasks && f.given === false,
    title: ["Tugas untuk satu orang", "A task for one person"], body: ["Pilih siapa yang mengerjakan, supaya tidak saling menunggu.", "Choose who does it, so nobody waits for someone else."], go: ["Buka Tugas", "Open Tasks"] },
  { key: "who-does-what", menu: "/pengaturan", href: "/pengaturan?tab=tim#s-jobs", pro: true, when: (f) => f.staff >= 1 && f.tasks && f.jobs === false,
    title: ["Tugas bisa terbagi sendiri", "Tasks can share themselves out"], body: ["Atur sekali siapa yang bersih-bersih dan siapa yang mengurus perbaikan.", "Say once who cleans and who handles repairs."], go: ["Atur sekarang", "Set it up"] },
  { key: "contract", menu: "/kamar", href: (f) => `/kamar/${f.new_room}`, pro: true, when: (f) => !!f.new_room && f.contracts === false,
    title: ["Kontrak untuk penghuni baru", "A contract for your new tenant"], body: ["Kirim tautannya, penghuni tanda tangan dari HP. Ada di halaman kamarnya.", "Send a link and they sign on their phone. It's on the room's page."], go: ["Buka kamarnya", "Open the room"] },
  { key: "wording", menu: "/pesan", href: "/pesan", when: (f) => f.late > 0 && !f.wording,
    title: ["Ada yang telat bayar?", "Someone paying late?"], body: ["Kata-kata pengingat WhatsApp bisa Anda ubah sesuai gaya kos Anda.", "You can change the WhatsApp reminder to suit your kos."], go: ["Ubah kata-katanya", "Change the wording"] },
  { key: "late-fee", menu: "/pengaturan", href: "/pengaturan?tab=harga#denda", pro: true, when: (f) => f.late_tenants >= 2 && f.late_fee === false,
    title: ["Sering ada yang telat bayar?", "Rent often paid late?"], body: ["Atur denda sesuai aturan Anda. Kozin yang menghitung, Anda yang memutuskan menagihnya.", "Set a late fee by your own rule. Kozin works it out, you decide whether to charge it."], go: ["Atur denda", "Set a late fee"] },
  { key: "install", menu: "/akun", href: "/akun#pasang", phone: true, when: (f) => f.living >= 2,
    title: ["Pasang Kozin di HP", "Install Kozin on your phone"], body: ["Buka dari ikon di layar utama, layar penuh, tanpa Play Store.", "Open it from an icon on your home screen, full screen, without the Play Store."], go: ["Pasang", "Install"] },
  { key: "costs", menu: "/bill", href: "/pengaturan/impor?jenis=biaya", pro: true, when: (f) => f.living > 0 && !f.costs,
    title: ["Biar untung bersihnya terlihat", "See your net profit"], body: ["Laporan butuh biaya listrik, air, dan gaji. Impor catatan lama, atau isi satu-satu di menu ini.", "Reports need your power, water and wages. Import old records, or add them one by one in this menu."], go: ["Impor biaya", "Import costs"] },
  { key: "signature", menu: "/akun", href: "/akun/tanda-tangan", when: (f) => f.paid && !f.signature,
    title: ["Kwitansi dengan tanda tangan Anda", "Receipts with your signature"], body: ["Tulis sekali, lalu tercetak sendiri di setiap kwitansi PDF.", "Sign once and it prints on every PDF receipt."], go: ["Buat tanda tangan", "Add a signature"] },
  { key: "second-step", menu: "/akun", href: "/akun/dua-langkah", when: (f) => !f.second_step && (f.staff > 0 || f.living > 0),
    title: ["Jaga data penghuni Anda", "Protect your tenants' data"], body: ["Dengan login dua langkah, kata sandi yang bocor saja tidak cukup untuk masuk.", "With two-step sign-in, a leaked password isn't enough to get in."], go: ["Nyalakan", "Turn it on"] },
  { key: "items", menu: "/fasilitas", href: "/pengaturan/impor?jenis=barang", pro: true, when: (f) => f.living > 0 && !f.items,
    title: ["Barang apa saja di tiap kamar?", "What's in each room?"], body: ["Catat kasur, AC, dan lemari, supaya jelas kalau ada yang rusak atau hilang. Daftar Excel bisa diimpor.", "Record mattresses, ACs and wardrobes, so damage or loss is clear. An Excel list can be imported."], go: ["Impor barang", "Import items"] },
  { key: "poster", menu: "/pengaturan", href: "/poster", when: (f) => f.living >= 3,
    title: ["Aturan kos siap cetak", "House rules, ready to print"], body: ["Ada poster aturan, WiFi, dan sampah. Tulisannya bisa diubah.", "Posters for rules, WiFi and rubbish. You can change the text."], go: ["Lihat poster", "See the posters"] },
  { key: "properties", menu: "/setup", href: "/?properti", when: (f) => f.one_property === true && f.living >= 1,
    title: ["Punya kos atau kontrakan lain?", "Do you have another kos or rental house?"], body: ["Tambahkan ke akun ini, lalu pindah dengan tombol di sebelah logo. Datanya tetap terpisah.", "Add it to this account, then switch with the button beside the logo. The data stays apart."], go: ["Tambah properti", "Add a property"] },
  { key: "past", menu: "/kamar", href: "/pengaturan/impor?jenis=lama", when: (f) => f.imported.includes("tenants") && !f.imported.includes("past") && f.living >= 3,
    title: ["Simpan riwayat penghuni lama", "Keep your past tenants"], body: ["Daftar siapa yang pernah tinggal juga bisa diimpor.", "Your list of who lived here before can be imported too."], go: ["Impor penghuni lama", "Import past tenants"] },
  { key: "day-rent", menu: "/pengaturan", href: "/pengaturan?tab=harga#s-day-rent", pro: true, when: (f) => f.day_rent === false && f.living >= 1 && f.units - f.living >= 3,
    title: ["Kamar kosong bisa disewa harian", "Rent empty rooms by the day"], body: ["Tamu bayar di depan, penghuni bulanan tetap didahulukan. Cek dulu izinnya di daerah Anda.", "Guests pay up front and monthly tenants still come first. Check the permits in your area first."], go: ["Lihat caranya", "See how"] },
  { key: "backup", menu: "/pengaturan", href: "/pengaturan/backup", pro: true, when: (f) => f.living >= 5,
    title: ["Punya salinan sendiri", "Keep your own copy"], body: ["Semua data kos bisa diunduh jadi satu file, terbuka tanpa Kozin.", "All your kos data downloads as one file that opens without Kozin."], go: ["Unduh backup", "Download a backup"] },
];

// `now`: something just happened that a tip answers (a staff invite was sent),
// so it doesn't wait for tomorrow. `phone`: in a phone's browser, not installed.
export function nextTip(f: TipFacts | null, pro: boolean, now = false, phone = false): Tip | null {
  if (!f || (!now && !f.rested)) return null;
  const r = TIPS.find((x) => (pro || !x.pro) && (phone || !x.phone) && !f.seen.includes(x.key) && x.when(f));
  return r ? { key: r.key, menu: r.menu, title: r.title, body: r.body, go: r.go, href: typeof r.href === "string" ? r.href : r.href(f) } : null;
}
