"use client";

import type { ReactNode } from "react";
import { useT } from "@/components/lang-provider";
import type { Lang } from "@/lib/i18n-shared";

export type KosCardData = {
  name: string;
  address: string;
  category: "kos" | "kontrakan";
  types: string[];
  opening: string;
  coords: { lat: number; lng: number } | null;
  logoUrl: string | null;
};

// Tenant-type chips: soft background, strong text, a dot of the same colour.
const TYPE_STYLE: Record<string, string> = {
  putri: "bg-[#fbe4ec] text-[#9d2b5a]",
  putra: "bg-[#e3eef7] text-[#1f5b8c]",
  campur: "bg-[#efe7fb] text-[#5b3a9c]",
  pasutri: "bg-[#e4f3ea] text-[#1f6b45]",
};

const PIN = (
  <>
    <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </>
);
const CAL = (
  <>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </>
);
const HOUSE = (
  <>
    <path d="M3 11 12 4l9 7" />
    <path d="M5 10v10h14V10" />
    <path d="M10 20v-5h4v5" />
  </>
);

function Icon({ children, className }: { children: ReactNode; className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

// The kos's profile as a little card, as designed in Figma ("Kartu kos").
// It is a physical-looking card, so it keeps its light paper colours in both
// light and dark mode.
export function KosCard({ data, lang, today }: { data: KosCardData; lang: Lang; today: string }) {
  const t = useT();
  const typeLabel: Record<string, string> = { putri: t("Putri", "Women"), putra: t("Putra", "Men"), campur: "Texas", pasutri: t("Pasutri", "Couples") };
  const hasName = data.name.trim().length > 0;
  const name = hasName ? data.name.trim() : data.category === "kos" ? t("Nama kos Anda", "Your kos name") : t("Nama kontrakan Anda", "Your rental name");
  const initials = name
    .replace(/^(kost?|kontrakan)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  const meta = data.category === "kos" ? t("Kos · sewa per kamar", "Boarding house · by the room") : t("Kontrakan · sewa rumah utuh", "House rental · whole house");

  // Address: first line, then the rest (kelurahan, city) smaller.
  const [addr1, ...addrRest] = data.address.trim().split(/\n|,(?=[^,]*$)/);

  let since: [string, string] | null = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(data.opening)) {
    const d = new Date(data.opening + "T00:00:00Z");
    const now = Date.parse(today + "T00:00:00Z");
    const month = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
    const years = Math.floor((now - d.getTime()) / (365.25 * 864e5));
    since =
      d.getTime() > now
        ? [t(`Buka ${month}`, `Opens ${month}`), t("Segera beroperasi", "Opening soon")]
        : [
            t(`Sejak ${month}`, `Since ${month}`),
            years >= 1 ? t(`${years} tahun beroperasi`, `${years} year${years === 1 ? "" : "s"} running`) : t("Baru buka", "Newly opened"),
          ];
  }

  const bbox = data.coords
    ? [data.coords.lng - 0.004, data.coords.lat - 0.0025, data.coords.lng + 0.004, data.coords.lat + 0.0025].join(",")
    : null;

  const row = (icon: ReactNode, main: string, sub: string | null, filled: boolean) => (
    <div className="flex items-start gap-3">
      <span className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] " + (filled ? "bg-[#f3e6cc] text-[#b88a3a]" : "bg-[#f6f0e5] text-[#8a7f72]")}>
        <Icon className="h-[18px] w-[18px]">{icon}</Icon>
      </span>
      <div className="min-w-0 pt-1">
        <p className={"text-sm leading-snug " + (filled ? "font-medium text-[#1c1917]" : "text-[#8a7f72]")}>{main}</p>
        {sub && <p className="mt-0.5 text-xs text-[#6b6257]">{sub}</p>}
      </div>
    </div>
  );

  return (
    <div className="space-y-[18px] rounded-[28px] bg-[#fffdf8] p-5 text-[#1c1917] shadow-[0_12px_32px_-8px_rgba(11,62,66,0.18)] ring-1 ring-[#e8dfd0]">
      <div className="flex items-center gap-3.5">
        {data.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- a signed or local preview URL
          <img src={data.logoUrl} alt="" className="h-[60px] w-[60px] shrink-0 rounded-[18px] object-cover ring-1 ring-[#e8dfd0]" />
        ) : hasName ? (
          <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[18px] bg-[#0e4b50] font-display text-[22px] font-extrabold text-[#f6f0e5]">
            {initials || "K"}
          </span>
        ) : (
          <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[18px] border border-dashed border-[#b4aa9c] bg-[#f6f0e5] text-[#8a7f72]">
            <Icon className="h-[26px] w-[26px]">{HOUSE}</Icon>
          </span>
        )}
        <div className="min-w-0">
          <p className={"break-words font-display text-xl font-extrabold leading-tight " + (hasName ? "text-[#0e4b50]" : "text-[#8a7f72]")}>{name}</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#6b6257]">{meta}</p>
        </div>
      </div>

      <ul className="flex flex-wrap gap-2" aria-label={t("Siapa yang boleh menyewa", "Who can rent")}>
        {data.types.length ? (
          data.types.map((x) => (
            <li key={x} className={"inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold " + (TYPE_STYLE[x] ?? "")}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              {typeLabel[x] ?? x}
            </li>
          ))
        ) : (
          <li className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f0e5] px-3 py-1.5 text-[13px] font-semibold text-[#8a7f72]">
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            {t("Pilih siapa yang boleh menyewa", "Pick who can rent")}
          </li>
        )}
      </ul>

      <div className="h-px bg-[#e8dfd0]" />

      {row(PIN, addr1?.trim() || t("Alamat muncul di sini", "The address shows here"), addrRest.join(",").trim() || null, Boolean(addr1?.trim()))}
      {row(CAL, since?.[0] ?? t("Tanggal buka (opsional)", "Opening date (optional)"), since?.[1] ?? null, Boolean(since))}

      {data.coords && bbox ? (
        <div className="relative overflow-hidden rounded-[18px] ring-1 ring-[#e8dfd0]">
          <iframe
            title={t("Peta lokasi kos", "Kos location map")}
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${data.coords.lat},${data.coords.lng}`}
            className="pointer-events-none block h-[150px] w-full border-0"
            loading="lazy"
          />
          <a
            href={`https://www.google.com/maps?q=${data.coords.lat},${data.coords.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute left-2.5 top-2.5 inline-flex min-h-8 items-center rounded-full bg-[#ffffff] px-3 text-xs font-semibold text-[#0e4b50] shadow-sm ring-1 ring-[#e8dfd0] hover:bg-[#f6f0e5]"
          >
            {t("Buka di Google Maps", "Open in Google Maps")}
          </a>
        </div>
      ) : (
        <div className="flex h-[150px] items-center justify-center rounded-[18px] border border-dashed border-[#b4aa9c] bg-[#f6f0e5] text-[13px] font-medium text-[#8a7f72]">
          {t("Titik peta muncul di sini", "The map pin shows here")}
        </div>
      )}
    </div>
  );
}
