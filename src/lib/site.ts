// Everything the public landing page says about you and your plans lives
// here, so you can change it without touching the page.
// Prices are in rupiah. null shows "Tanya harga". The plan contents below
// are a first draft: change, add or remove lines freely.

export const SITE = {
  whatsapp: "6289524807894", // international format, no + or spaces
  whatsappText: "+62 895-2480-7894", // the same number, as people read it
  // Where owners write to us: shown on every page and the reply address of our
  // mails. Our own mails are sent FROM info@kozin.id (ALERT_FROM), which is also
  // the address Midtrans and other companies have. Both are ImprovMX aliases;
  // cs@ must exist there before this goes live.
  email: "cs@kozin.id",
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
  forId: string;
  forEn: string;
  // One line under the price, same spot on every card: rooms · kos · staff.
  limitsId: string;
  limitsEn: string;
  // The few that decide it; the comparison table (plan-table.tsx) has them all.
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
    limitsId: "10 kamar · 1 kos · tanpa staf",
    limitsEn: "10 rooms · 1 kos · no staff",
    featuresId: ["Kamar kosong langsung kelihatan", "Tagihan sewa otomatis tiap bulan", "Kirim ke WhatsApp, sekali ketuk", "Tagihan dan kwitansi PDF", "Booking, DP, dan deposit"],
    featuresEn: ["Spot empty rooms at a glance", "Automatic rent bills every month", "Send on WhatsApp in one tap", "PDF bills and receipts", "Bookings, down payments and deposits"],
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
    // "Kozin menagih sewa untuk Anda" once automatic WhatsApp reminders are live.
    forId: "Tahu untungnya, bukan kira-kira.",
    forEn: "Know your profit, no more guessing.",
    limitsId: "Kamar tanpa batas · 1 kos · 3 staf",
    limitsEn: "Unlimited rooms · 1 kos · 3 staff",
    featuresId: ["Semua fitur Free", "Biaya operasional dan untung bersih otomatis", "Laporan Excel dan PDF", "Denda telat ikut aturan Anda", "Akun penjaga, Anda pilih siapa boleh lihat uang", "Perbaikan, servis AC, dan barang tiap kamar", "Segera: pengingat WhatsApp otomatis", "Segera: kontrak digital"],
    featuresEn: ["Everything in Free", "Operating costs and automatic net profit", "Excel and PDF reports", "Late fees follow your rule", "A caretaker login, you choose who sees the money", "Repairs, AC service and each room's items", "Coming soon: automatic WhatsApp reminders", "Coming soon: digital contract"],
  },
  {
    id: "juragan",
    name: "Juragan",
    price: 119000,
    yearly: 1190000,
    soon: true,
    forId: "Lihat semua kos Anda sekaligus.",
    forEn: "See all your kos at once.",
    limitsId: "2–8 kos · kamar dan staf tanpa batas",
    limitsEn: "2–8 kos · unlimited rooms and staff",
    featuresId: ["Semua fitur Pro di tiap kos", "Semua kos di satu layar", "Bandingkan untung antar kos", "Akses staf per kos", "Pindah penghuni antar kos"],
    featuresEn: ["Everything in Pro, for each kos", "All your kos on one screen", "Compare profit between kos", "Staff access per kos", "Move tenants between kos"],
  },
];

export function waLink(text: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}
