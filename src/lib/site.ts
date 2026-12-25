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
  legal: { name: "Ahza Rafie Khalis", address: "Kemayoran, Jakarta Pusat", updated: "2026-12-24", final: false,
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
  id: "free" | "basic" | "pro" | "juragan";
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
// 2026-12-25 (owner): Pro will cover 2 kos and Juragan 3-5. One account still
// runs one kos, so Pro's limits line says 1 kos until that is built.
// These are what the landing page promises; migration 0058 enforces the room
// and staff limits (docs/MULTI-OWNER-PLAN.md).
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
    featuresId: ["Kamar kosong langsung kelihatan", "Tagihan sewa dibuat otomatis tiap bulan", "Kirim ke WhatsApp, sekali ketuk", "Booking, DP, deposit, tamu: tercatat rapi", "Segera: kwitansi PDF", "Segera: info kos siap kirim ke calon penghuni"],
    featuresEn: ["Spot empty rooms at a glance", "Rent bills made for you every month", "Send on WhatsApp in one tap", "Bookings, DPs, deposits, guests: all tracked", "Coming soon: PDF receipts", "Coming soon: kos info to send to new tenants"],
  },
  {
    id: "basic",
    name: "Basic",
    price: 49000,
    yearly: 490000,
    trialDays: 14,
    featured: true,
    badgeId: "Pas untuk 11–30 kamar",
    badgeEn: "Fits 11–30 rooms",
    // Rp49.000 / 30 days = Rp1.633
    hookId: "Kurang dari Rp2.000 sehari untuk seluruh kos Anda.",
    hookEn: "Less than Rp2,000 a day for your whole kos.",
    forId: "Tahu untungnya, bukan kira-kira.",
    forEn: "Know your profit, no more guessing.",
    limitsId: "30 kamar · 1 kos · 1 staf",
    limitsEn: "30 rooms · 1 kos · 1 staff",
    featuresId: ["Semua fitur Free", "Kelola fasilitas: barang tiap kamar, servis AC, perbaikan", "Untung bersih setelah semua biaya, bisa dibuka di Excel", "Denda telat ikut aturan Anda, tagih sekali ketuk", "Akun untuk penjaga, lengkap dengan daftar tugasnya. Uang Anda tetap tersembunyi", "Segera: laporan PDF", "Segera: kalender kamar", "Segera: scan KTP"],
    featuresEn: ["Everything in Free", "Manage facilities: each room's items, AC service, repairs", "Net profit after every cost, opens in Excel", "Late fees follow your rule, charged in one tap", "A login for your caretaker with their own to-do list. Your money stays hidden", "Coming soon: PDF reports", "Coming soon: room calendar", "Coming soon: ID scan"],
  },
  {
    id: "pro",
    name: "Pro",
    price: 79000,
    yearly: 790000,
    hookId: "Lebih dari 30 kamar atau punya 2+ staf? Cuma Rp30.000 lebih dari Basic.",
    hookEn: "Over 30 rooms or 2+ staff? Just Rp30,000 more than Basic.",
    // Drop "Segera/Soon" once automatic WhatsApp reminders are live.
    forId: "Segera: Kozin menagih sewa untuk Anda.",
    forEn: "Soon: Kozin chases the rent for you.",
    limitsId: "Kamar tanpa batas · 1 kos · staf tanpa batas",
    limitsEn: "Unlimited rooms · 1 kos · unlimited staff",
    featuresId: ["Semua fitur Basic", "Email harian: siapa yang telat bayar, biaya apa yang lewat jatuh tempo", "Bantuan didahulukan lewat WhatsApp", "Segera: 2 kos dalam satu akun", "Segera: pengingat WhatsApp otomatis", "Segera: kontrak digital", "Segera: beri tugas ke penjaga, peran dan riwayat staf", "Segera: backup data ZIP"],
    featuresEn: ["Everything in Basic", "Daily email: who's late paying, which costs are overdue", "Priority help on WhatsApp", "Coming soon: 2 kos in one account", "Coming soon: automatic WhatsApp reminders", "Coming soon: digital contract", "Coming soon: give your caretaker tasks, staff roles and history", "Coming soon: ZIP data backup"],
  },
  {
    id: "juragan",
    name: "Juragan",
    price: 149000,
    yearly: 1490000,
    soon: true,
    hookId: "Satu harga untuk 3 sampai 5 kos: sekitar Rp30.000 per kos kalau punya 5.",
    hookEn: "One price for 3 to 5 kos: about Rp30,000 per kos when you run 5.",
    forId: "Lihat semua kos Anda sekaligus.",
    forEn: "See all your kos at once.",
    limitsId: "3–5 kos · kamar dan staf tanpa batas",
    limitsEn: "3–5 kos · unlimited rooms and staff",
    featuresId: ["Semua fitur Pro di tiap kos", "Ringkasan semua kos di satu layar", "Akses staf diatur per kos", "Bantuan setup langsung"],
    featuresEn: ["Everything in Pro, for each kos", "All kos on one screen", "Staff access set per kos", "Hands-on setup help"],
  },
];

export function waLink(text: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}
