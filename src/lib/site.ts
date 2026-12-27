// Everything the public landing page says about you and your plans lives
// here, so you can change it without touching the page.
// Prices are in rupiah. null shows "Tanya harga". The plan contents below
// are a first draft: change, add or remove lines freely.

export const SITE = {
  whatsapp: "6289524807894", // international format, no + or spaces
  whatsappText: "+62 895-2480-7894", // the same number, as people read it
  // Public address; ImprovMX forwards info@kozin.id to the founder's inbox.
  email: "info@kozin.id",
  founder: "Ahza",
  linkedin: "https://www.linkedin.com/in/ahzark",
  // Kozin's own accounts and its Google Play page. Empty = shown as "Segera",
  // without a link. Paste the full address once the account exists.
  social: { youtube: "", instagram: "", tiktok: "", facebook: "" },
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
  // full one is a home address. final: true only after a lawyer's check; until
  // then both pages say "draft" and stay out of Google.
  legal: { name: "Ahza Rafie Khalis", address: "Kemayoran, Jakarta Pusat", updated: "2026-12-26", final: false,
    // Business licence number (NIB) and PSE registration number; shown on every public page once filled in.
    nib: "", pse: "" },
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
  // One selling line under the price.
  hookId?: string;
  hookEn?: string;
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
    hookId: "Kos bertambah besar? Tinggal ganti paket, data Anda tetap ada.",
    hookEn: "Growing? Just change plans, your data stays.",
    forId: "Pengganti buku catatan, gratis selamanya.",
    forEn: "Replaces your notebook, free for good.",
    limitsId: "10 kamar · 1 kos · tanpa staf",
    limitsEn: "10 rooms · 1 kos · no staff",
    featuresId: ["Kamar kosong langsung kelihatan", "Tagihan sewa dibuat otomatis tiap bulan", "Kirim ke WhatsApp, sekali ketuk", "Tagihan dan kwitansi PDF dengan logo Anda, kwitansinya bertanda tangan", "Booking, DP, deposit, tamu: tercatat rapi", "Segera: info kos siap kirim ke calon penghuni"],
    featuresEn: ["Spot empty rooms at a glance", "Rent bills made for you every month", "Send on WhatsApp in one tap", "PDF bills and receipts with your logo, receipts signed", "Bookings, DPs, deposits, guests: all tracked", "Coming soon: kos info to send to new tenants"],
  },
  {
    id: "pro",
    name: "Pro",
    price: 79000,
    yearly: 790000,
    trialDays: 14,
    featured: true,
    badgeId: "Pas untuk 11+ kamar",
    badgeEn: "Fits 11+ rooms",
    // Rp79.000 / 30 days = Rp2.633
    hookId: "Kurang dari Rp3.000 sehari untuk seluruh kos Anda.",
    hookEn: "Less than Rp3,000 a day for your whole kos.",
    // "Kozin menagih sewa untuk Anda" once automatic WhatsApp reminders are live.
    forId: "Tahu untungnya, bukan kira-kira.",
    forEn: "Know your profit, no more guessing.",
    limitsId: "Kamar tanpa batas · 1 kos · 3 staf",
    limitsEn: "Unlimited rooms · 1 kos · 3 staff",
    featuresId: ["Semua fitur Free", "Kelola fasilitas: barang tiap kamar, servis AC, perbaikan", "Untung bersih setelah semua biaya, dengan jenis biaya buatan Anda. Laporan Excel atau PDF", "Denda telat ikut aturan Anda, tagih sekali ketuk", "Akun untuk penjaga, lengkap dengan daftar tugasnya. Anda pilih siapa boleh lihat keuangan", "Email harian: siapa yang telat bayar, biaya apa yang lewat jatuh tempo", "Bantuan didahulukan lewat WhatsApp", "Segera: pengingat WhatsApp otomatis", "Segera: kalender kamar, scan KTP", "Segera: beri tugas ke penjaga", "Segera: backup data ZIP"],
    featuresEn: ["Everything in Free", "Manage facilities: each room's items, AC service, repairs", "Net profit after every cost, with your own cost types. Reports in Excel or PDF", "Late fees follow your rule, charged in one tap", "A login for your caretaker with their own to-do list. You choose who sees the money", "Daily email: who's late paying, which costs are overdue", "Priority help on WhatsApp", "Coming soon: automatic WhatsApp reminders", "Coming soon: room calendar, ID scan", "Coming soon: give your caretaker tasks", "Coming soon: ZIP data backup"],
  },
  {
    id: "juragan",
    name: "Juragan",
    price: 119000,
    yearly: 1190000,
    soon: true,
    hookId: "Satu harga untuk 2 sampai 8 kos: kurang dari Rp15.000 per kos kalau punya 8.",
    hookEn: "One price for 2 to 8 kos: under Rp15,000 per kos when you run 8.",
    forId: "Lihat semua kos Anda sekaligus.",
    forEn: "See all your kos at once.",
    limitsId: "2–8 kos · kamar dan staf tanpa batas",
    limitsEn: "2–8 kos · unlimited rooms and staff",
    featuresId: ["Semua fitur Pro di tiap kos", "Semua kos di satu layar, dengan satu laporan gabungan", "Bandingkan untung antar kos dan antar kamar", "Pindahkan penghuni ke kos Anda yang lain", "Akses staf per kos, dengan peran dan riwayat perubahan", "Foto bukti kerja dari penjaga", "Kontrak digital dan peraturan kos untuk penghuni", "Peringatan kalau tagihan listrik atau air tidak wajar", "Rekap bulanan untuk keluarga atau rekan usaha", "Bantuan setup langsung"],
    featuresEn: ["Everything in Pro, for each kos", "All kos on one screen, with one combined report", "Compare profit between kos and between rooms", "Move a tenant to another of your kos", "Staff access per kos, with roles and change history", "Photo proof of your caretaker's work", "Digital contract and house rules for tenants", "A warning when a power or water bill looks unusual", "Monthly recap for family or business partners", "Hands-on setup help"],
  },
];

export function waLink(text: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}
