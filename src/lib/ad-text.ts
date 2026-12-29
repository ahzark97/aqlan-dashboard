// The words for a "kos for rent" advert, per place it is posted. Always in
// Indonesian: they are for people looking for a room. Tested in
// tests/free-tools.test.mjs.
export type Ad = { kos: string; place: string; near: string; who: string; price: number; deposit: number; empty: number; has: string[]; more: string; phone: string };

export const WHO: { id: string; en: string }[] = [
  { id: "Putri", en: "Women" }, { id: "Putra", en: "Men" }, { id: "Campur", en: "Mixed" }, { id: "Putri dan pasutri", en: "Women and couples" }, { id: "Pasutri", en: "Couples" },
];
// match: how the item may be called in a kos's own list.
export const HAS: { id: string; en: string; match: RegExp }[] = [
  { id: "AC", en: "Air conditioning", match: /^ac\b/i }, { id: "Kamar mandi dalam", en: "Own bathroom", match: /^shower|^toilet/i }, { id: "Air panas", en: "Hot water", match: /pemanas air|water heater/i },
  { id: "WiFi", en: "WiFi", match: /wifi|router/i }, { id: "Kasur", en: "Mattress", match: /^kasur/i }, { id: "Lemari", en: "Wardrobe", match: /^lemari/i }, { id: "Meja dan kursi", en: "Desk and chair", match: /^meja\b/i },
  { id: "Dapur bersama", en: "Shared kitchen", match: /^kompor/i }, { id: "Kulkas bersama", en: "Shared fridge", match: /^kulkas/i }, { id: "Mesin cuci", en: "Washing machine", match: /mesin cuci/i },
  { id: "Parkir motor", en: "Motorbike parking", match: /parkir/i }, { id: "Parkir mobil", en: "Car parking", match: /parkir mobil/i }, { id: "CCTV", en: "CCTV", match: /cctv/i }, { id: "Penjaga kos", en: "Caretaker", match: /penjaga/i },
];

const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} juta` : `${Math.round(n / 1000).toLocaleString("id-ID")} ribu`);
const lines = (a: (string | false | 0 | undefined | null)[]) => a.filter((x): x is string => typeof x === "string").join("\n").replace(/\n{3,}/g, "\n\n").trim();
const tag = (s: string) => "#" + s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "");
// "Kemayoran, Jakarta Pusat" is "Kemayoran" in a short text.
const area = (s: string) => s.split(",")[0].trim();

// X counts an emoji as two and stops at 280; Threads allows 500, so one text
// that fits X works on both. The least important parts go first when it is long.
export const X_MAX = 280;
export const xLength = (s: string): number => [...s].reduce((n, c) => n + (c.codePointAt(0)! > 0x10ff ? 2 : 1), 0);
const fitX = (parts: { text: string | false; drop?: number }[]): string => {
  let left = parts.filter((p): p is { text: string; drop?: number } => typeof p.text === "string");
  for (;;) {
    const text = lines(left.map((p) => p.text));
    const next = Math.max(0, ...left.map((p) => p.drop ?? 0));
    if (xLength(text) <= X_MAX || !next) return xLength(text) <= X_MAX ? text : [...text].slice(0, X_MAX - 40).join("").trimEnd() + "…";
    left = left.filter((p) => p.drop !== next);
  }
};

// left: chosen facilities that had no room (only the text for X has a limit).
export function adTexts(a: Ad): { id: string; where: [string, string]; text: string; left?: string[] }[] {
  const name = a.kos.trim() || "Kos", place = a.place.trim(), near = a.near.trim(), more = a.more.trim(), phone = a.phone.trim();
  const who = a.who.toLowerCase(), left = a.empty > 0 ? `${a.empty} kamar kosong` : "", per = a.price ? `${rp(a.price)}/bulan` : "";
  // As many of the chosen facilities as fit, the others by name.
  const forX = (n: number): string => fitX([
    { text: `Ada yang lagi cari kos ${who}${place ? ` di ${area(place)}` : ""}? ${name} masih ada ${a.empty > 0 ? `${a.empty} kamar` : "kamar"} 🏠` }, { text: "" },
    { text: near !== "" && `📍 Dekat ${near}`, drop: 2 }, { text: a.price > 0 && `💰 ${short(a.price)}/bulan` }, { text: n > 0 && `✅ ${a.has.slice(0, n).join(", ")}`, drop: 3 }, { text: "" },
    { text: phone ? `WA ${phone}, atau reply aja 😊` : "Reply atau DM aja ya 😊" }, { text: place ? tag(`kost ${area(place)}`) : "#infokost", drop: 4 },
  ]);
  let n = a.has.length;
  while (n > 0 && !forX(n).includes("✅")) n--;
  return [
    {
      id: "situs", where: ["Mamikos, OLX, dan situs iklan", "Mamikos, OLX and listing sites"],
      text: lines([
        `${name}, kos ${who}${place ? ` di ${place}` : ""}`, "",
        `${name} menerima penghuni ${who}.${near ? ` Dekat ${near}.` : ""}${left ? ` Tersedia ${left}.` : ""}`, "",
        a.has.length > 0 && "Fasilitas:", ...a.has.map((x) => `- ${x}`), "",
        per && `Harga: ${per}`, a.deposit > 0 && `Deposit: ${rp(a.deposit)}, kembali saat keluar`, more && `Catatan: ${more}`, "",
        phone ? `Survei bisa dijadwalkan lewat WhatsApp ${phone}.` : "Survei bisa dijadwalkan lewat chat.",
      ]),
    },
    {
      id: "facebook", where: ["Grup Facebook", "Facebook groups"],
      text: lines([
        `🏠 KOS ${a.who.toUpperCase()}${place ? ` ${place.toUpperCase()}` : ""}`, left && `Sisa ${left}!`, "",
        near && `📍 Dekat ${near}`, per && `💰 ${per}`, a.has.length > 0 && `✅ ${a.has.join(", ")}`, more && `📝 ${more}`, "",
        phone ? `Minat? WA ${phone}, boleh survei dulu 😊` : "Minat? Inbox ya, boleh survei dulu 😊",
      ]),
    },
    {
      id: "whatsapp", where: ["Status WhatsApp", "WhatsApp status"],
      text: lines([`Ada kamar kosong di ${name}${place ? `, ${area(place)}` : ""} 🏠`, [`Kos ${who}`, a.price && `${short(a.price)}/bulan`, a.has.join(", ")].filter(Boolean).join(" · "), "Yang cari kos, atau punya teman yang cari, chat saya ya 😊"]),
    },
    {
      id: "threads", where: ["Threads dan X (Twitter)", "Threads and X (Twitter)"],
      text: forX(n), left: a.has.slice(n),
    },
    {
      id: "instagram", where: ["Instagram", "Instagram"],
      text: lines([
        `Cari kos ${who}${place ? ` di ${area(place)}` : ""}? ${name} masih ada kamar ✨`, "",
        per && `💰 ${per}`, near && `📍 Dekat ${near}`, a.has.length > 0 && `🛏️ ${a.has.join(", ")}`, "",
        phone ? `Chat WA ${phone} untuk jadwal survei.` : "DM untuk jadwal survei.", "",
        [...new Set(["#kost", "#infokost", tag(`kost ${a.who.split(" ")[0]}`), place && tag(`kost ${area(place)}`), place.includes(",") && tag(`kost ${place.split(",")[1]}`)].filter(Boolean))].join(" "),
      ]),
    },
  ];
}
