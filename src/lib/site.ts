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
// These are what the landing page promises; migration 0058 enforces the room
// and staff limits (docs/MULTI-OWNER-PLAN.md).
export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    forId: "Untuk kos kecil, gratis selamanya.",
    forEn: "For a small kos, free for good.",
    limitsId: "10 kamar · 1 kos · tanpa staf",
    limitsEn: "10 rooms · 1 kos · no staff",
    featuresId: ["Kamar kosong, terisi, dipesan: sekali lihat", "Tagihan sewa dibuat otomatis tiap bulan", "Kirim tagihan ke WhatsApp, sekali ketuk", "Booking, DP, deposit, tamu menginap: tercatat rapi", "Harga khusus dan promo", "Biaya air, parkir, wifi ikut tagihan sewa"],
    featuresEn: ["Empty, occupied, booked: at a glance", "Rent bills created for you every month", "Send bills to WhatsApp in one tap", "Bookings, DPs, deposits, overnight guests: all tracked", "Special prices and promos", "Water, parking, wifi added to the rent bill"],
  },
  {
    id: "basic",
    name: "Basic",
    price: 49000,
    yearly: 490000,
    trialDays: 7,
    featured: true,
    badgeId: "Pas untuk 11–30 kamar",
    badgeEn: "Fits 11–30 rooms",
    forId: "Untuk pemilik yang ingin tahu untungnya.",
    forEn: "For owners who want to see their profit.",
    limitsId: "30 kamar · 1 kos · 1 staf",
    limitsEn: "30 rooms · 1 kos · 1 staff",
    featuresId: ["Semua fitur Free", "Tahu untung bersih tiap bulan", "Listrik, air, gaji penjaga tercatat", "Unduh laporan untuk Excel", "Kerusakan dipantau sampai beres", "Denda telat dihitung otomatis, Anda yang menagih", "Staf bekerja tanpa melihat uang"],
    featuresEn: ["Everything in Free", "Know your net profit every month", "Power, water, caretaker pay tracked", "Download reports for Excel", "Repairs followed until fixed", "Late fees worked out for you, billed when you say so", "Staff work without seeing the money"],
  },
  {
    id: "pro",
    name: "Pro",
    price: 79000,
    yearly: 790000,
    hookId: "Lebih dari 30 kamar atau punya 2+ staf? Cuma Rp30.000 lebih dari Basic.",
    hookEn: "Over 30 rooms or 2+ staff? Just Rp30,000 more than Basic.",
    forId: "Untuk kos besar dengan staf.",
    forEn: "For bigger kos with staff.",
    limitsId: "Kamar tanpa batas · 1 kos · staf tanpa batas",
    limitsEn: "Unlimited rooms · 1 kos · unlimited staff",
    featuresId: ["Semua fitur Basic", "Kamar dan staf tanpa batas", "Email harian pada jam pilihan Anda: siapa yang telat bayar dan biaya gedung yang lewat jatuh tempo", "Bantuan didahulukan lewat WhatsApp", "Segera: pengingat WhatsApp otomatis", "Segera: backup data ZIP"],
    featuresEn: ["Everything in Basic", "Unlimited rooms and staff", "Daily email at the hour you choose: who's late paying and which bills are overdue", "Priority help on WhatsApp", "Coming soon: automatic WhatsApp reminders", "Coming soon: ZIP data backup"],
  },
  {
    id: "juragan",
    name: "Juragan",
    price: 149000,
    yearly: 1490000,
    soon: true,
    hookId: "Satu harga untuk 2 sampai 5 kos: sekitar Rp30.000 per kos kalau punya 5.",
    hookEn: "One price for 2 to 5 kos: about Rp30,000 per kos when you run 5.",
    forId: "Untuk pemilik 2–5 kos.",
    forEn: "For owners of 2–5 kos.",
    limitsId: "2–5 kos · kamar dan staf tanpa batas",
    limitsEn: "2–5 kos · unlimited rooms and staff",
    featuresId: ["Semua fitur Pro di tiap kos", "Ringkasan semua kos di satu layar", "Akses staf diatur per kos", "Bantuan setup langsung"],
    featuresEn: ["Everything in Pro, for each kos", "All kos on one screen", "Staff access set per kos", "Hands-on setup help"],
  },
];

export function waLink(text: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}
