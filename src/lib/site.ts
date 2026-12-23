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

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    forId: "Untuk mulai mencoba dengan kos kecil.",
    forEn: "For trying it out with a small kos.",
    featuresId: ["Sampai 3 kamar", "Peta kamar dan data penghuni", "Tagihan sewa dan pengingat WhatsApp", "Booking, DP, deposit, dan tamu", "Harga khusus dan promo"],
    featuresEn: ["Up to 3 rooms", "Room map and tenant records", "Rent bills and WhatsApp reminders", "Bookings, down payments, deposits, guests", "Special prices and promos"],
  },
  {
    id: "basic",
    name: "Basic",
    price: 49000,
    yearly: 490000,
    trialDays: 7,
    badgeId: "Pas untuk kos kecil",
    badgeEn: "Fits a small kos",
    forId: "Untuk kos yang dikelola sendiri.",
    forEn: "For a kos you run yourself.",
    featuresId: ["Semua fitur Free", "Sampai 15 kamar", "Biaya gedung dan laporan bulanan", "Fasilitas dan perbaikan", "Denda telat", "1 akun staf"],
    featuresEn: ["Everything in Free", "Up to 15 rooms", "Building costs and monthly report", "Facilities and repairs", "Late fees", "1 staff account"],
  },
  {
    id: "pro",
    name: "Pro",
    price: 99000,
    yearly: 990000,
    trialDays: 7,
    featured: true,
    badgeId: "Paling lengkap",
    badgeEn: "Most complete",
    hookId: "Cuma Rp50.000 lebih dari Basic: kamar dan staf tanpa batas, plus otomatis.",
    hookEn: "Just Rp50,000 more than Basic: unlimited rooms and staff, plus automation.",
    forId: "Untuk kos besar dengan staf.",
    forEn: "For bigger kos with staff.",
    featuresId: ["Semua fitur Basic", "Kamar dan staf tanpa batas", "Email peringatan tiap pagi", "Ekspor laporan CSV", "Bantuan prioritas lewat WhatsApp", "Segera: pengingat WhatsApp otomatis", "Segera: backup data ZIP"],
    featuresEn: ["Everything in Basic", "Unlimited rooms and staff", "Alert email every morning", "CSV report export", "Priority help on WhatsApp", "Coming soon: automatic WhatsApp reminders", "Coming soon: ZIP data backup"],
  },
  {
    id: "juragan",
    name: "Juragan",
    price: 299000,
    yearly: 2990000,
    soon: true,
    hookId: "Sekitar Rp60.000 per kos kalau punya 5 kos.",
    hookEn: "About Rp60,000 per kos when you run 5.",
    forId: "Untuk pemilik 2–5 kos.",
    forEn: "For owners of 2–5 kos.",
    featuresId: ["Semua fitur Pro di tiap kos", "2–5 kos dalam satu akun", "Ringkasan semua kos di satu layar", "Staf dibatasi per kos", "Bantuan setup langsung"],
    featuresEn: ["Everything in Pro, for each kos", "2–5 kos in one account", "All kos on one screen", "Staff limited per kos", "Hands-on setup help"],
  },
];

export function waLink(text: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}
