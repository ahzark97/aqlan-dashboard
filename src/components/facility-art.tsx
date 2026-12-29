// Line drawings of the standard kos items, one per facility type.
// Teal strokes with a soft gold fill, drawn on a 48 x 48 grid.
import type { ReactNode } from "react";
import { wordLook } from "@/components/word-look";

const F = "var(--color-gold-200)"; // accent fill
const S = "var(--color-emerald-50)"; // light fill

const ART: Record<string, ReactNode> = {
  "Tempat tidur besi": (
    <>
      <path d="M7 12v26M41 20v18" />
      <path d="M7 16h6M7 20h6" />
      <rect x="7" y="26" width="34" height="6" rx="1.5" fill={F} />
      <path d="M7 32h34M10 38h0M38 38h0" />
      <path d="M13 26v-4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v4" fill={S} />
    </>
  ),
  "Kasur rebonit": (
    <>
      <path d="M6 22c0-2 1.5-3.5 3.5-3.5h29c2 0 3.5 1.5 3.5 3.5v8c0 2-1.5 3.5-3.5 3.5h-29C7.5 33.5 6 32 6 30z" fill={F} />
      <path d="M6 26h36" />
      <path d="M14 22v1M22 22v1M30 22v1M38 22v1M10 30h0M18 30h0M26 30h0M34 30h0" strokeWidth="2.4" />
    </>
  ),
  Bantal: (
    <>
      <path d="M8 17c5-3 27-3 32 0 2 4 2 10 0 14-5 3-27 3-32 0-2-4-2-10 0-14z" fill={F} />
      <path d="M15 21c4 2 14 2 18 0" />
    </>
  ),
  Guling: (
    <>
      <rect x="5" y="18" width="38" height="12" rx="6" fill={F} />
      <path d="M12 18.5v11M36 18.5v11" />
    </>
  ),
  Sprei: (
    <>
      <path d="M9 14h22l8 8v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V16a2 2 0 0 1 2-2z" fill={F} />
      <path d="M31 14v6a2 2 0 0 0 2 2h6" fill={S} />
      <path d="M12 26h18M12 31h12" />
    </>
  ),
  "Lemari (dengan safe)": (
    <>
      <rect x="10" y="6" width="28" height="36" rx="2" fill={S} />
      <path d="M24 6v24M10 30h28" />
      <path d="M21 17v4M27 17v4" />
      <rect x="15" y="33" width="18" height="6" rx="1" fill={F} />
      <circle cx="28.5" cy="36" r="1" />
    </>
  ),
  Meja: (
    <>
      <rect x="5" y="17" width="38" height="5" rx="1.5" fill={F} />
      <path d="M9 22v18M39 22v18" />
      <rect x="26" y="22" width="11" height="8" rx="1" fill={S} />
      <path d="M30 26h3" />
    </>
  ),
  Kursi: (
    <>
      <path d="M15 7h18v15H15z" fill={S} />
      <rect x="12" y="22" width="24" height="5" rx="1.5" fill={F} />
      <path d="M14 27v14M34 27v14M15 22V7M33 22V7" />
    </>
  ),
  AC: (
    <>
      <rect x="5" y="12" width="38" height="16" rx="3" fill={S} />
      <path d="M9 23h30" />
      <circle cx="37" cy="17" r="1" fill="currentColor" />
      <path d="M15 33c1 2 1 4 0 6M24 33c1 2 1 4 0 6M33 33c1 2 1 4 0 6" stroke="var(--color-emerald-600)" />
    </>
  ),
  "Meteran listrik token": (
    <>
      <rect x="11" y="5" width="26" height="38" rx="3" fill={S} />
      <rect x="15" y="10" width="18" height="8" rx="1" fill={F} />
      <path d="M18 14h4" />
      <path d="M17 24h2M23 24h2M29 24h2M17 29h2M23 29h2M29 29h2M17 34h2M23 34h2M29 34h2" strokeWidth="2.2" />
    </>
  ),
  Shower: (
    <>
      <path d="M12 42V12a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v3" />
      <path d="M21 15h14l-2 5H23z" fill={F} />
      <path d="M24 25v2M28 25v4M32 25v2M26 31v2M30 31v3" stroke="var(--color-emerald-600)" />
    </>
  ),
  "Toilet duduk": (
    <>
      <rect x="10" y="6" width="14" height="14" rx="2" fill={S} />
      <path d="M8 22h30a0 0 0 0 1 0 0c0 6-5 10-11 10h-8c-6 0-11-4-11-10z" fill={F} />
      <path d="M17 32l-2 10h14l-2-10" />
    </>
  ),
  "Rak tempat sabun": (
    <>
      <path d="M8 26h32l-3 8H11z" fill={S} />
      <path d="M8 18v8M40 18v8" />
      <rect x="17" y="18" width="14" height="8" rx="4" fill={F} />
    </>
  ),
  "Jemuran handuk": (
    <>
      <path d="M6 12h36M9 12V9M39 12V9" />
      <path d="M14 12h20v22l-4-3-3 3-3-3-3 3-3-3-4 3z" fill={F} />
      <path d="M18 20h12" />
    </>
  ),
  Ember: (
    <>
      <path d="M10 18h28l-3 22a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2z" fill={F} />
      <path d="M10 18c0-8 28-8 28 0" />
      <path d="M12 25h24" />
    </>
  ),
  Gayung: (
    <>
      <path d="M8 20h20v12a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z" fill={F} />
      <path d="M28 23h12a2 2 0 0 1 0 4H28" fill={S} />
      <path d="M8 24h20" />
    </>
  ),
  Keset: (
    <>
      <rect x="5" y="16" width="38" height="16" rx="2" fill={F} />
      <path d="M10 20v8M15 20v8M20 20v8M25 20v8M30 20v8M35 20v8M40 20v8" />
    </>
  ),
  "Tempat sampah": (
    <>
      <path d="M8 13h32M19 13V9h10v4" />
      <path d="M11 13h26l-2 27a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2z" fill={F} />
      <path d="M19 19v17M24 19v17M29 19v17" />
    </>
  ),
  "Rak helm": (
    <>
      <path d="M6 40V8M42 40V8M6 24h36M6 40h36" />
      <path d="M11 24c0-7 4-11 9-11s9 4 9 11z" fill={F} />
      <path d="M29 24h3" />
    </>
  ),
  Jendela: (
    <>
      <rect x="9" y="6" width="30" height="34" rx="2" fill={S} />
      <path d="M24 6v34M9 23h30M6 40h36" />
      <path d="M14 11l6 6" stroke="var(--color-gold-500)" />
    </>
  ),
  "Ruang jemur": (
    <>
      <path d="M6 20 24 8l18 12" />
      <path d="M9 18v22h30V18" fill={S} />
      <path d="M13 24h22" />
      <path d="M16 24v8h5v-8M27 24v6h5v-6" fill={F} />
    </>
  ),
  "Kulkas bersama": (
    <>
      <rect x="12" y="5" width="24" height="38" rx="3" fill={S} />
      <path d="M12 18h24M16 10v4M16 23v6" />
      <rect x="21" y="25" width="10" height="12" rx="1.5" fill={F} />
    </>
  ),
  "Router WiFi": (
    <>
      <rect x="7" y="28" width="34" height="10" rx="2.5" fill={F} />
      <path d="M12 28v-8M36 28v-8" />
      <path d="M17 33h0M22 33h0" strokeWidth="2.6" />
      <path d="M18 16c3.5-3 8.5-3 12 0M14 12c6-5 14-5 20 0" stroke="var(--color-emerald-600)" />
    </>
  ),
  CCTV: (
    <>
      <path d="M8 14l26 7-3 9-25-7z" fill={F} />
      <circle cx="13" cy="21" r="2" fill={S} />
      <path d="M33 25l6 2v8M33 35h12" />
    </>
  ),
};

const FALLBACK = (
  <>
    <rect x="9" y="12" width="30" height="26" rx="3" fill={F} />
    <path d="M9 20h30M20 12v8M28 12v8" />
  </>
);

// Product photos in public/facilities (made in Figma, 512px WebP), keyed by
// the Indonesian facility type name. Types without one keep the drawing.
const PHOTO: Record<string, string> = {
  "Tempat tidur besi": "tempat-tidur-besi",
  "Kasur rebonit": "kasur-rebonit",
  Bantal: "bantal",
  Guling: "guling",
  Sprei: "sprei",
  "Lemari (dengan safe)": "lemari",
  Meja: "meja",
  Kursi: "kursi",
  AC: "ac",
  "Meteran listrik token": "meteran-listrik-token",
  Shower: "shower",
  "Toilet duduk": "toilet-duduk",
  "Rak tempat sabun": "rak-tempat-sabun",
  "Jemuran handuk": "jemuran-handuk",
  Ember: "ember",
  Gayung: "gayung",
  Keset: "keset",
  "Tempat sampah": "tempat-sampah",
  "Rak helm": "rak-helm",
  Jendela: "jendela",
  "Ruang jemur": "ruang-jemur",
  "Kulkas bersama": "kulkas-bersama",
  "Router WiFi": "router-wifi",
  CCTV: "cctv",
  "Tempat sampah besar": "tempat-sampah-besar",
  "Alat kebersihan": "alat-kebersihan",
  Sofa: "sofa",
  "Rak sepatu": "rak-sepatu",
  "Kunci pintu": "kunci-pintu",
  "Kunci safe": "kunci-safe",
  "Kunci pagar": "kunci-pagar",
  "Alat pemadam api": "alat-pemadam-api",
  Dispenser: "dispenser",
  "Mesin cuci": "mesin-cuci",
  Kompor: "kompor",
  "Tabung gas": "tabung-gas",
  "Rice cooker": "rice-cooker",
  Panci: "panci",
  Wajan: "wajan",
  Baterai: "baterai",
  "Container kulkas": "container-kulkas",
  "Piring dan mangkuk": "piring",
  Gelas: "gelas",
  "Sendok dan garpu": "sendok-garpu",
  "Pisau dan talenan": "pisau-talenan",
  "Rak piring": "rak-piring",
  "Teko listrik": "teko-listrik",
  Microwave: "microwave",
  "Bak cuci piring": "bak-cuci-piring",
  Gorden: "tirai",
  "Kipas angin": "kipas-angin",
  "Gantungan handuk": "gantungan-handuk",
  Cermin: "cermin",
  "Meja rias": "meja-rias",
  "Meja makan": "meja-makan",
  TV: "tv",
  "Exhaust fan": "exhaust-fan",
  "Toilet jongkok": "toilet-jongkok",
  Wastafel: "wastafel",
  "Water heater": "water-heater",
  Bathtub: "bathtub",
  "Kartu akses": "kartu-akses",
  "Jemuran baju": "jemuran-baju",
};

// The owner's own items ("Meja belajar", "kulkas mini") borrow the photo of
// the item they start with: in Indonesian the thing itself comes first.
const LIKE: [RegExp, string][] = [
  [/^(cermin|kaca rias)\b/i, "cermin"], [/^meja rias\b/i, "meja-rias"], [/^meja makan\b/i, "meja-makan"], [/^(tv|televisi)\b/i, "tv"], [/^exhaust\b/i, "exhaust-fan"],
  [/^(toilet|kloset|closet|wc) jongkok\b/i, "toilet-jongkok"], [/^wastafel(?! dapur)\b/i, "wastafel"], [/^(water heater|pemanas air)\b/i, "water-heater"], [/^bath ?tub\b/i, "bathtub"],
  [/^(kunci (pagar|gerbang|gembok)|gembok)\b/i, "kunci-pagar"], [/^((alat |tabung )?pemadam|apar|fire extinguisher)\b/i, "alat-pemadam-api"], [/^(kartu akses|access card)\b/i, "kartu-akses"], [/^jemuran (baju|pakaian)\b/i, "jemuran-baju"],
  [/^(kasur|springbed|spring bed)\b/i, "kasur-rebonit"], [/^(tempat tidur|ranjang|dipan)\b/i, "tempat-tidur-besi"], [/^bantal\b/i, "bantal"], [/^guling\b/i, "guling"],
  [/^(sprei|seprai)\b/i, "sprei"], [/^lemari\b/i, "lemari"], [/^meja\b/i, "meja"], [/^(kursi|bangku)\b/i, "kursi"], [/^ac\b/i, "ac"], [/^shower\b/i, "shower"],
  [/^(toilet|kloset|closet)\b(?! jongkok)/i, "toilet-duduk"], [/^ember\b/i, "ember"], [/^gayung\b/i, "gayung"], [/^keset\b/i, "keset"], [/^(tempat|tong) sampah\b/i, "tempat-sampah"],
  [/^jendela\b/i, "jendela"], [/^kulkas\b/i, "kulkas-bersama"], [/^(router|modem|wifi)\b/i, "router-wifi"], [/^cctv\b/i, "cctv"], [/^sofa\b/i, "sofa"],
  [/^kompor\b/i, "kompor"], [/^(tabung gas|gas|elpiji|lpg)\b/i, "tabung-gas"], [/^(rice ?cooker|penanak nasi|magic ?com)\b/i, "rice-cooker"], [/^panci\b/i, "panci"], [/^(wajan|penggorengan|teflon)\b/i, "wajan"],
  [/^(piring|mangkuk|mangkok)\b/i, "piring"], [/^(gelas|cangkir)\b/i, "gelas"], [/^(sendok|garpu)\b/i, "sendok-garpu"], [/^(pisau|talenan)\b/i, "pisau-talenan"], [/^rak piring\b/i, "rak-piring"],
  [/^(teko|ketel)\b/i, "teko-listrik"], [/^microwave\b/i, "microwave"], [/^(bak cuci|wastafel dapur|sink)\b/i, "bak-cuci-piring"],
  [/^(gorden|gordyn|tirai|curtain)\b/i, "tirai"], [/^kipas\b/i, "kipas-angin"], [/^gantungan handuk\b/i, "gantungan-handuk"],
  [/^(container|kontainer|wadah|kotak makan(an)?|tupperware)\b/i, "container-kulkas"], [/^bat(?:erai|re|u baterai)\b/i, "baterai"], [/^dispenser\b/i, "dispenser"], [/^mesin cuci\b/i, "mesin-cuci"], [/^rak sepatu\b/i, "rak-sepatu"], [/^rak helm\b/i, "rak-helm"], [/^rak sabun\b/i, "rak-tempat-sabun"],
];

export function facilityPhoto(name: string): string | null {
  const file = PHOTO[name] ?? (ART[name] ? undefined : LIKE.find(([re]) => re.test(name.trim()))?.[1]);
  return file ? `/facilities/${file}.webp` : null;
}

// The product photo for a facility type, or null when it has none. Sits on
// a bg-photo surface so its grey background blends in (dimmed in dark mode).
export function FacilityPhoto({ name, className }: { name: string; className: string }) {
  const src = facilityPhoto(name);
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element -- small static WebP, already sized
  return <img src={src} alt="" aria-hidden="true" loading="lazy" decoding="async" className={"facility-photo " + className} />;
}

export function FacilityArt({ name, className = "h-10 w-10" }: { name: string; className?: string }) {
  // An item without a drawing gets an icon from a word in its name.
  const Icon = ART[name] ? null : wordLook(name)?.Icon;
  if (Icon) return <Icon className={className} strokeWidth={1.4} aria-hidden="true" />;
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ART[name] ?? FALLBACK}
    </svg>
  );
}
