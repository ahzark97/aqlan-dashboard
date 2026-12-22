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
    featuresId: ["Sampai 3 kamar", "Peta kamar dan data penghuni", "Tagihan sewa dan tandai lunas", "Pengingat lewat WhatsApp", "Harga khusus dan promo per penghuni", "Booking, DP, deposit, dan tamu menginap"],
    featuresEn: ["Up to 3 rooms", "Room map and tenant records", "Rent bills and mark as paid", "WhatsApp reminders", "Custom and promo rates per tenant", "Bookings, down payments, deposits and guests"],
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
    featuresId: ["Sampai 15 kamar", "Semua fitur Free", "Biaya operasional, termasuk tagihan tahunan", "Fasilitas, token listrik, dan perbaikan", "Laporan keuangan bulanan", "Denda telat dan keluar paksa", "1 akun staf"],
    featuresEn: ["Up to 15 rooms", "Everything in Free", "Running costs, yearly bills too", "Facilities, power tokens and repairs", "Monthly financial report", "Late fees and forced move-out", "1 staff account"],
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
    featuresId: ["Kamar tanpa batas", "Semua fitur Basic", "Staf tanpa batas", "Email peringatan setiap pagi", "Ekspor laporan CSV", "Segera: pengingat WhatsApp otomatis", "Segera: backup data ZIP", "Bantuan prioritas lewat WhatsApp"],
    featuresEn: ["Unlimited rooms", "Everything in Basic", "Unlimited staff", "Alert email every morning", "CSV report export", "Coming soon: automatic WhatsApp reminders", "Coming soon: ZIP data backup", "Priority help on WhatsApp"],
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
    featuresId: ["2–5 kos dalam satu akun", "Semua fitur Pro di tiap kos", "Ringkasan semua kos di satu layar", "Staf bisa dibatasi per kos", "Bantuan setup langsung"],
    featuresEn: ["2–5 kos in one account", "Everything in Pro for each kos", "All kos summed up on one screen", "Staff can be limited to one kos", "Hands-on setup help"],
  },
];

export function waLink(text: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}
