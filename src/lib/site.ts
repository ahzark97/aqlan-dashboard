import { waChat } from "@/lib/wa-link";
// Everything the public landing page says about you and your plans lives
// here, so you can change it without touching the page.
// Prices are in rupiah. null shows "Tanya harga". The plan contents below
// are a first draft: change, add or remove lines freely.

export const SITE = {
  whatsapp: "6289524807894", // international format, no + or spaces
  whatsappText: "+62 895-2480-7894", // the same number, as people read it
  // The one address for everything: customers write here, our mails are sent
  // from it (ALERT_FROM) and Midtrans has it. An ImprovMX alias receives it.
  email: "info@kozin.id",
  founder: "Ahza",
  ownRooms: 13, // rooms in the founder's own kos, which runs on Kozin
  linkedin: "https://www.linkedin.com/company/kozinindonesia", // Kozin's company page
  // Kozin's own accounts and its Google Play page. Empty = shown as "Segera",
  // without a link. Paste the full address once the account exists.
  social: { youtube: "", instagram: "https://www.instagram.com/kozin.id/", threads: "https://www.threads.com/@kozin.id", tiktok: "", facebook: "https://www.facebook.com/profile.php?id=61598367682851" },
  playStore: "",
  // The landing page's film: a YouTube id (the part after "v="). Empty = the
  // screen says "Segera tayang". Name YouTube in /privasi before filling it in.
  video: "",
  // Real owners only, with their OK; the first three show. Empty = blank tags.
  testimonials: [] as { quote: string; name: string; kos: string; area: string }[],
  // Pitch deck: a link anyone can open, or a file in public/ (this PDF is made
  // from the deck in the owner's Claude artifacts). Empty = not shown.
  deck: "/kozin-pitch-deck.pdf",
  // One or two sentences about you, in each language. Empty = a short default.
  aboutId: "",
  aboutEn: "",
  // Privacy policy (/privasi) and terms (/ketentuan): who runs Kozin and
  // where, shown on every public page. address: district only, because the
  // full one is a home address. final: the owner's decision of
  // 2026-12-28, before a lawyer's check (still open); false brings back the
  // "draft" label and keeps the pages out of Google.
  legal: { name: "Ahza Rafie Khalis", address: "Kemayoran, Jakarta Pusat", updated: "2026-12-29", final: true,
    // Business licence number (NIB) and PSE registration number; shown on every public page once filled in.
    nib: "2812260094432", pse: "" },
  // Refund policy (/pengembalian-dana). days: full refund after a first
  // payment; replyDays and payoutDays are working days.
  refund: { days: 7, replyDays: 3, payoutDays: 14 },
  // Complaints, in working days: first answer, then a solution or decision.
  complaint: { replyDays: 3, solveDays: 14 },
  // The government's consumer complaint desk. Permendag 19/2026 article 13
  // requires showing it (ditjenpktn.kemendag.go.id/konsultasi-online, checked 2026-12-24).
  consumerDesk: { whatsapp: "6285311111010", whatsappText: "0853-1111-1010", email: "pengaduan.konsumen@kemendag.go.id" },
};

export type Plan = {
  id: "free" | "pro" | "juragan";
  name: string;
  // Rupiah per month; 0 = free; null = not decided yet.
  price: number | null;
  // Rupiah per year, paid up front; null = no yearly option.
  yearly?: number | null;
  // Free trial length in days; omit for no trial.
  trialDays?: number;
  featured?: boolean;
  // Not usable yet: the card says "coming soon" instead of selling it.
  soon?: boolean;
  // Small label on top of the card.
  badgeId?: string;
  badgeEn?: string;
  forId: string;
  forEn: string;
  // One line under the price, same spot on every card: rooms · kos · staff.
  limitsId: string;
  limitsEn: string;
  featuresId: string[];
  featuresEn: string[];
};

// Plans, set 2026-12-23 against KosBos, KelolaPro and Kamaru (all free for
// 20+ rooms; their paid plans around Rp99k include automatic WhatsApp).
// Free is 10 rooms on purpose: a kos with 11+ rooms is a business that pays.
// 2026-12-25 (owner): three plans; Basic (Rp49k, 30 rooms) was folded into
// Pro, which took over its features and 14-day trial. 2026-12-26 (owner): Pro is
// one kos, Juragan 2-8 for Rp119k (two Pro accounts cost more than one Juragan).
// One account still runs one kos, so Juragan stays "soon" until that is built.
// These are what the landing page promises; migrations 0058 and 0061 enforce the
// room and staff limits (docs/MULTI-OWNER-PLAN.md).
export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    forId: "Semua yang dasar, gratis selamanya.",
    forEn: "All the basics, free for good.",
    limitsId: "10 kamar atau rumah · 1 properti · tanpa staf",
    limitsEn: "10 rooms or houses · 1 property · no staff",
    featuresId: ["Kamar atau rumah kosong langsung kelihatan", "Tagihan sewa disiapkan sendiri: bulanan untuk kos, tahunan atau sesuai pilihan Anda untuk kontrakan", "Kirim ke WhatsApp, sekali ketuk", "Tagihan dan kwitansi PDF dengan logo Anda, kwitansinya bertanda tangan", "Bisa dipesan sebelum kosong. DP, deposit, dan tamu tercatat rapi", "30+ pesan siap kirim untuk calon penyewa dan penghuni: harga, kamar kosong, survei, info WiFi"],
    featuresEn: ["Spot empty rooms or houses at a glance", "Rent bills made for you: monthly for a kos, yearly or any length you choose for a house", "Send on WhatsApp in one tap", "PDF bills and receipts with your logo, receipts signed", "Take a booking before it's empty. DPs, deposits and guests all tracked", "30+ ready-made messages for prospects and tenants: prices, empty rooms, visits, WiFi details"],
  },
  {
    id: "pro",
    name: "Pro",
    price: 79000,
    yearly: 790000,
    trialDays: 14,
    featured: true,
    badgeId: "Pas untuk 11+ unit",
    badgeEn: "Fits 11+ units",
    // "Kozin menagih sewa untuk Anda" once automatic WhatsApp reminders are live.
    forId: "Tahu untungnya, bukan kira-kira.",
    forEn: "Know your profit, no more guessing.",
    limitsId: "Kamar atau rumah tanpa batas · 1 properti · 3 staf",
    limitsEn: "Unlimited rooms or houses · 1 property · 3 staff",
    featuresId: ["Semua fitur Free", "Untung bersih setelah semua biaya, dengan jenis biaya buatan Anda. Laporan Excel atau PDF", "Denda telat ikut aturan Anda, tagih sekali ketuk", "Akun untuk penjaga, lengkap dengan daftar tugasnya. Anda pilih siapa boleh lihat keuangan", "Kelola fasilitas: barang tiap kamar, servis AC, perbaikan", "Email pagi berisi yang harus diurus, dan rekap malam berisi yang terjadi hari itu", "Kirim pesan ke grup atau ke semua penghuni satu per satu, dan simpan foto kos siap salin ke chat", "Kontrak digital: penghuni baca dan tanda tangan di HP, bisa ditambah e-meterai", "Beri tugas ke penjaga dan lihat foto hasilnya. Penghuni bisa lapor kerusakan lewat QR", "Kalender kamar: terisi, dipesan, dan kosong dalam satu layar", "Foto kamar sebelum dan sesudah disewa, tampil berdampingan", "Peringatan kalau listrik atau air lebih tinggi dari biasanya", "Backup semua data dan foto dalam satu ZIP, sekali ketuk", "Bantuan didahulukan lewat WhatsApp", "Segera: pengingat WhatsApp otomatis", "Segera: scan KTP, untung per kamar"],
    featuresEn: ["Everything in Free", "Net profit after every cost, with your own cost types. Reports in Excel or PDF", "Late fees follow your rule, charged in one tap", "A login for your caretaker with their own to-do list. You choose who sees the money", "Manage facilities: each room's items, AC service, repairs", "A morning email with what needs doing, and an evening recap of what happened that day", "Send messages to a group or to every tenant one by one, and keep photos of your kos ready to paste in a chat", "Digital contract: tenants read and sign it on their phone, with e-meterai if you need it", "Give your caretaker tasks and see a photo of the result. Tenants can report damage with a QR code", "Room calendar: lived in, booked and empty on one screen", "Photos of a room before and after a stay, side by side", "A warning when power or water is higher than usual", "Backup of all your data and photos in one ZIP, one tap", "Priority help on WhatsApp", "Coming soon: automatic WhatsApp reminders", "Coming soon: ID scan, profit per room"],
  },
  {
    id: "juragan",
    name: "Juragan",
    price: 119000,
    yearly: 1190000,
    soon: true,
    forId: "Lihat semua properti Anda sekaligus.",
    forEn: "See all your properties at once.",
    limitsId: "2–8 properti · unit dan staf tanpa batas",
    limitsEn: "2–8 properties · unlimited units and staff",
    featuresId: ["Semua fitur Pro di tiap properti", "Semua kos dan kontrakan di satu layar, dengan satu laporan gabungan", "Bandingkan untung antar properti", "Pindahkan penghuni ke properti Anda yang lain", "Akses staf per properti, dengan peran dan riwayat perubahan", "Rekap bulanan dan bagi hasil untuk keluarga atau rekan usaha", "Bantuan setup langsung"],
    featuresEn: ["Everything in Pro, for each property", "All your kos and houses on one screen, with one combined report", "Compare profit between properties", "Move a tenant to another of your properties", "Staff access per property, with roles and change history", "Monthly recap and profit sharing for family or business partners", "Hands-on setup help"],
  },
];

export function waLink(text: string): string {
  return waChat(SITE.whatsapp, text);
}
