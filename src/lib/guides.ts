// The free pages for owners who search on Google. Each has its own address,
// is open to everyone and may be indexed. Titles in Indonesian and English.
export const GUIDES = [
  { href: "/poster-kos", id: "Poster & tanda kos", en: "Kos posters & signs" },
  { href: "/kwitansi-kos", id: "Kwitansi kos", en: "Kos receipt" },
  { href: "/teks-iklan-kos", id: "Teks iklan kos", en: "Kos adverts" },
  { href: "/kalkulator-kos", id: "Kalkulator untung kos", en: "Kos profit calculator" },
  { href: "/contoh-kontrak-kos", id: "Contoh kontrak kos", en: "Sample kos contract" },
  { href: "/cara-menagih-sewa-kos", id: "Cara menagih sewa kos", en: "How to collect rent" },
] as const;
export type Guide = (typeof GUIDES)[number];
