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
    featuresId: ["Sampai 10 kamar", "Kamar kosong, terisi, dipesan: sekali lihat", "Tagihan sewa jadi sendiri tiap bulan", "Tagih lewat WhatsApp, sekali ketuk", "Booking, DP, deposit, tamu: tercatat rapi", "Harga khusus dan promo"],
    featuresEn: ["Up to 10 rooms", "Empty, occupied, booked: at a glance", "Rent bills made for you every month", "Remind on WhatsApp in one tap", "Bookings, DPs, deposits, guests: all tracked", "Special prices and promos"],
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
    featuresId: ["Semua fitur Free", "Sampai 30 kamar", "Tahu untung bersih tiap bulan", "Listrik, air, gaji penjaga tercatat", "Laporan ke Excel sekali klik", "Kerusakan dipantau sampai beres", "Denda telat ditagih otomatis", "1 staf, tanpa lihat uang"],
    featuresEn: ["Everything in Free", "Up to 30 rooms", "Know your net profit every month", "Power, water, caretaker pay tracked", "Report to Excel in one click", "Repairs followed until fixed", "Late fees billed automatically", "1 staff account, no money shown"],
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
    featuresId: ["Semua fitur Basic", "Kamar dan staf tanpa batas", "Email tiap pagi: siapa yang telat bayar", "Dibantu langsung lewat WhatsApp", "Segera: pengingat WhatsApp otomatis", "Segera: backup data ZIP"],
    featuresEn: ["Everything in Basic", "Unlimited rooms and staff", "Morning email: who's late paying", "Direct help on WhatsApp", "Coming soon: automatic WhatsApp reminders", "Coming soon: ZIP data backup"],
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
    featuresId: ["Semua fitur Pro di tiap kos", "2–5 kos dalam satu akun", "Ringkasan semua kos di satu layar", "Staf dibatasi per kos", "Bantuan setup langsung"],
    featuresEn: ["Everything in Pro, for each kos", "2–5 kos in one account", "All kos on one screen", "Staff limited per kos", "Hands-on setup help"],
  },
];

export function waLink(text: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}
