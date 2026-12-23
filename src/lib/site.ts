// Everything the public landing page says about you and your plans lives
// here, so you can change it without touching the page.
// Prices are in rupiah. null shows "Tanya harga". The plan contents below
// are a first draft: change, add or remove lines freely.

export const SITE = {
  whatsapp: "6289524807894", // international format, no + or spaces
  email: "ahzarafiekhalis@gmail.com",
  founder: "Ahza",
  // One or two sentences about you, in each language. Empty = a short default.
  aboutId: "",
  aboutEn: "",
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
// Billing isn't built yet: these are what the landing page promises, and
// docs/MULTI-OWNER-PLAN.md holds the limits the database will enforce.
export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    forId: "Untuk kos kecil, gratis selamanya.",
    forEn: "For a small kos, free for good.",
    limitsId: "10 kamar · 1 kos · tanpa staf",
    limitsEn: "10 rooms · 1 kos · no staff",
    featuresId: ["Kamar kosong, terisi, dipesan: sekali lihat", "Tagihan sewa jadi sendiri tiap bulan", "Tagih lewat WhatsApp, sekali ketuk", "Booking, DP, deposit, tamu: tercatat rapi", "Harga khusus dan promo"],
    featuresEn: ["Empty, occupied, booked: at a glance", "Rent bills made for you every month", "Remind on WhatsApp in one tap", "Bookings, DPs, deposits, guests: all tracked", "Special prices and promos"],
  },
  {
    id: "basic",
    name: "Basic",
    price: 49000,
    yearly: 490000,
    trialDays: 7,
    featured: true,
    badgeId: "Paling pas untuk kebanyakan kos",
    badgeEn: "Fits most kos",
    forId: "Untuk kos yang ingin tahu untung-ruginya.",
    forEn: "For a kos that wants to know its profit.",
    limitsId: "30 kamar · 1 kos · 1 staf",
    limitsEn: "30 rooms · 1 kos · 1 staff",
    featuresId: ["Semua fitur Free", "Tahu untung bersih tiap bulan", "Listrik, air, gaji penjaga tercatat", "Laporan ke Excel sekali klik", "Kerusakan dipantau sampai beres", "Denda telat ditagih otomatis", "Staf tidak melihat uang"],
    featuresEn: ["Everything in Free", "Know your net profit every month", "Power, water, caretaker pay tracked", "Report to Excel in one click", "Repairs followed until fixed", "Late fees billed automatically", "Staff never see the money"],
  },
  {
    id: "pro",
    name: "Pro",
    price: 79000,
    yearly: 790000,
    hookId: "Cuma Rp30.000 lebih dari Basic: kamar dan staf tanpa batas.",
    hookEn: "Just Rp30,000 more than Basic: unlimited rooms and staff.",
    forId: "Untuk kos besar dengan staf.",
    forEn: "For bigger kos with staff.",
    limitsId: "Kamar tanpa batas · 1 kos · staf tanpa batas",
    limitsEn: "Unlimited rooms · 1 kos · unlimited staff",
    featuresId: ["Semua fitur Basic", "Email tiap pagi: siapa yang telat bayar", "Dibantu langsung lewat WhatsApp", "Segera: pengingat WhatsApp otomatis", "Segera: backup data ZIP"],
    featuresEn: ["Everything in Basic", "Morning email: who's late paying", "Direct help on WhatsApp", "Coming soon: automatic WhatsApp reminders", "Coming soon: ZIP data backup"],
  },
  {
    id: "juragan",
    name: "Juragan",
    price: 199000,
    yearly: 1990000,
    soon: true,
    hookId: "Sekitar Rp40.000 per kos kalau punya 5 kos.",
    hookEn: "About Rp40,000 per kos when you run 5.",
    forId: "Untuk pemilik 2–5 kos.",
    forEn: "For owners of 2–5 kos.",
    limitsId: "2–5 kos · kamar dan staf tanpa batas",
    limitsEn: "2–5 kos · unlimited rooms and staff",
    featuresId: ["Semua fitur Pro di tiap kos", "Ringkasan semua kos di satu layar", "Staf bisa dibatasi per kos", "Bantuan setup langsung"],
    featuresEn: ["Everything in Pro, for each kos", "All kos on one screen", "Staff limited per kos", "Hands-on setup help"],
  },
];

export function waLink(text: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}
