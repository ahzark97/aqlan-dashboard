import { word, type Lang } from "@/lib/i18n-shared";
import { Pic } from "./pic";
import { wordLook } from "./word-look";
import Link from "next/link";
import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

// Shared look for the money pages (Dashboard, Pembayaran, Bill Gedung).
// A quiet summary card with the key figures; everything else is rows
// inside a single panel.

export type Figure = {
  label: string;
  value: ReactNode;
  note?: string;
  href?: string;
  tone?: "plain" | "alert" | "good";
  // The one that matters most, shown big. Without it, the first one is.
  lead?: boolean;
};

const FIGURE_TONE = { plain: "text-stone-900", alert: "text-red-700", good: "text-emerald-700" };

// One big number, the rest as quiet lines beside it (below it on phones).
export function SummaryStrip({ heading, figures }: { heading?: ReactNode; figures: Figure[] }) {
  const lead = figures.find((f) => f.lead) ?? figures[0];
  const rest = figures.filter((f) => f !== lead);
  // The whole line is tappable, through the label's link.
  const label = (f: Figure) =>
    f.href ? <Link href={f.href} className="after:absolute after:inset-0 after:rounded-xl hover:after:bg-emerald-600/5">{f.label}</Link> : f.label;
  return (
    <section className="slab tint-card overflow-hidden rounded-2xl bg-white text-stone-900">
      {heading && <div className="flex items-center justify-between gap-2 px-5 pt-3.5 sm:px-6 sm:pt-4">{heading}</div>}
      <dl className="flex flex-wrap items-center gap-x-10 gap-y-3 px-5 py-4 sm:px-6 sm:py-5">
        <div className="relative min-w-[min(100%,15rem)] flex-1">
          <dt className="text-sm text-stone-600">{label(lead)}</dt>
          <dd className={"mt-1 font-display text-4xl font-semibold tabular-nums leading-none tracking-[-0.03em] sm:text-5xl " + FIGURE_TONE[lead.tone ?? "plain"]}>
            {lead.value}
          </dd>
          {lead.note && <dd className="mt-2 text-sm leading-snug text-stone-500">{lead.note}</dd>}
        </div>
        <div className="min-w-[min(100%,16rem)] flex-1 divide-y divide-stone-100">
          {rest.map((f) => (
            <div key={f.label} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2.5">
              <dt className="text-sm text-stone-700">{label(f)}</dt>
              <dd className={"row-span-2 text-right font-display text-lg font-semibold tabular-nums tracking-[-0.02em] " + FIGURE_TONE[f.tone ?? "plain"]}>{f.value}</dd>
              {f.note && <dd className="text-xs leading-snug text-stone-500">{f.note}</dd>}
            </div>
          ))}
        </div>
      </dl>
    </section>
  );
}

// The room number as a small tile, like in the building grid.
export function RoomBadge({ code }: { code: string }) {
  return (
    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 font-display text-sm font-semibold text-emerald-800">
      {code}
    </span>
  );
}

// A titled list: one panel, rows separated by hairlines.
export function Panel({
  title,
  action,
  children,
  id,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section id={id ? `${id}-section` : undefined} aria-labelledby={id} className="jump-target scroll-mt-6 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2 px-1">
        <h2 id={id} className="text-lg">
          {title}
        </h2>
        {action}
      </div>
      <div className="slab overflow-hidden rounded-2xl bg-white">{children}</div>
    </section>
  );
}

// A section that waits behind a tap: its name and one line of news, the rest
// inside. Its own picture and colour tell the closed ones apart. A link to its id (/fasilitas#token) opens it (see ScrollToHash).
export function Fold({ title, Icon, tone, note, alert = false, id, children }: { title: string; Icon: LucideIcon; tone: string; note?: string; alert?: boolean; id: string; children: ReactNode }) {
  return (
    <details id={`${id}-section`} className="jump-target slab group/fold scroll-mt-6 overflow-hidden rounded-2xl bg-white">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5">
        <span aria-hidden="true" className={"grid h-10 w-10 shrink-0 place-items-center rounded-xl " + tone}><Icon className="h-5 w-5" /></span>
        <h2 id={id} className="min-w-0 flex-1 text-base">{title}</h2>
        {note && <span className={"text-right text-sm " + (alert ? "font-semibold text-gold-700" : "text-stone-600")}>{note}</span>}
        <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-stone-400 transition-transform group-open/fold:rotate-180" />
      </summary>
      <div className="border-t border-stone-100">{children}</div>
    </details>
  );
}

export function EmptyRow({ children }: { children: ReactNode }) {
  return <p className="px-4 py-4 text-sm text-stone-600">{children}</p>;
}

// An empty list: a 3D picture, one sentence and, when there is something to
// do, one button. `small` is for lists that are often empty.
export function EmptyState({ pic, small, action, children }: { pic: string; small?: boolean; action?: { href: string; label: string }; children: ReactNode }) {
  return (
    <div className={small ? "flex items-center gap-3 px-4 py-4 sm:px-5" : "flex flex-col items-center gap-3 px-6 py-8 text-center"}>
      <Pic name={pic} className={small ? "h-10 w-10 shrink-0" : "h-20 w-20"} />
      <p className={"text-sm text-stone-600 " + (small ? "" : "max-w-sm")}>{children}</p>
      {action && (
        <Link href={action.href} className="key key-teal key-small inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-semibold">
          {action.label}
        </Link>
      )}
    </div>
  );
}

// A tiny ring that fills up as a due date comes closer. Decoration only: the
// words beside it say the same.
export function MiniRing({ share, late }: { share: number; late?: boolean }) {
  const C = 2 * Math.PI * 7;
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 -rotate-90" fill="none" strokeWidth="3.5" aria-hidden="true">
      <circle cx="10" cy="10" r="7" className="stroke-stone-200" />
      <circle cx="10" cy="10" r="7" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, Math.max(0, share)))} className={late ? "stroke-red-600" : "stroke-gold-500"} />
    </svg>
  );
}

// Status in words; only late gets colour.
export function StatusText({ label, daysLate, lang = "id" }: { label: string; daysLate?: number; lang?: Lang }) {
  const late = label === "Terlambat";
  const paid = label === "Lunas";
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 text-sm font-medium " +
        (late ? "text-red-700" : paid ? "text-emerald-700" : label === "Kurang bayar" ? "text-gold-700" : "text-stone-600")
      }
    >
      <span
        aria-hidden="true"
        className={"h-2 w-2 rounded-full " + (late ? "bg-red-600" : paid ? "bg-emerald-600" : label === "Kurang bayar" ? "bg-gold-500" : "bg-stone-400")}
      />
      {word(label, lang)}
      {late && daysLate ? (lang === "en" ? ` ${daysLate} day${daysLate === 1 ? "" : "s"}` : ` ${daysLate} hari`) : ""}
    </span>
  );
}

export const buttonPrimary =
  "key key-teal key-small inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold";
// The tinted one: for the same action repeated on every row of a list.
export const buttonSoft =
  "key key-soft inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold";
export const buttonQuiet =
  "key key-plain key-small inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold";

export function WhatsAppIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-[#1f7a4d]">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.7-.3-1.4-.7-2-1.3-.5-.5-1-1.1-1.3-1.7-.1-.2 0-.4.1-.5l.4-.5.3-.4v-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.6.6-.9 1.3-.9 2.1 0 .9.4 1.8 1 2.6 1.1 1.5 2.4 2.7 4.1 3.4 1.4.6 2.2.7 3 .4.6-.2 1.2-.6 1.5-1.2.1-.3.2-.7.1-1-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

// Each bill type keeps its own colour, so a glance tells them apart.
export const BILL_TINT: Record<string, string> = {
  listrik_gedung: "bg-cat-power text-cat-power-ink",
  internet: "bg-cat-net text-cat-net-ink",
  air_pam: "bg-cat-water text-cat-water-ink",
  gaji_penjaga: "bg-cat-pay text-cat-pay-ink",
  layanan_online: "bg-cat-online text-cat-online-ink",
  lainnya: "bg-cat-other text-cat-other-ink",
  komisi: "bg-gold-100 text-gold-700",
  perawatan: "bg-cat-water text-cat-water-ink",
};
// Dot colours for the month strip (same hues, solid).
export const BILL_DOT: Record<string, string> = {
  listrik_gedung: "bg-cat-power-ink",
  internet: "bg-cat-net-ink",
  air_pam: "bg-cat-water-ink",
  gaji_penjaga: "bg-cat-pay-ink",
  layanan_online: "bg-cat-online-ink",
  lainnya: "bg-cat-other-ink",
  komisi: "bg-gold-500",
  perawatan: "bg-cat-water-ink",
};

// Small line icons for building bills.
// name: what the bill is, for the types whose own icon says little ("Lainnya").
export function BillIcon({ category, name = "" }: { category: string; name?: string }) {
  const look = ["lainnya", "perawatan", "layanan_online"].includes(category) ? wordLook(name) : null;
  if (look) {
    return (
      <span className={"inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl " + look.tone}>
        <look.Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} />
      </span>
    );
  }
  const path: Record<string, ReactNode> = {
    listrik_gedung: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />,
    internet: (
      <>
        <path d="M2 9a15 15 0 0 1 20 0" />
        <path d="M5 12.5a10 10 0 0 1 14 0" />
        <path d="M8.5 16a5 5 0 0 1 7 0" />
        <circle cx="12" cy="19.5" r="1" />
      </>
    ),
    air_pam: <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" />,
    gaji_penjaga: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    layanan_online: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </>
    ),
    perawatan: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5Z" />,
    komisi: (
      <>
        <path d="M19 5 5 19" />
        <circle cx="7" cy="7" r="2.5" />
        <circle cx="17" cy="17" r="2.5" />
      </>
    ),
    lainnya: (
      <>
        <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
        <path d="M9 8h6M9 12h6" />
      </>
    ),
  };
  return (
    <span className={"inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl " + (BILL_TINT[category] ?? BILL_TINT.lainnya)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {path[category] ?? path.lainnya}
      </svg>
    </span>
  );
}

// A bill's tile: the brand's logo when one is known, else the type icon.
export function BillMark({ category, name, logo }: { category: string; name?: string; logo?: { title: string; hex: string; path?: string; letters?: string; src?: string } | null }) {
  if (!logo) return <BillIcon category={category} name={name} />;
  if (logo.src) {
    return (
      <span title={logo.title} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-stone-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo.src} alt={logo.title} width={28} height={28} className="h-7 w-7 object-contain" />
      </span>
    );
  }
  if (!logo.path) {
    return (
      <span
        role="img"
        aria-label={logo.title}
        title={logo.title}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-base font-bold tracking-tight text-white"
        style={{ background: logo.hex }}
      >
        {logo.letters}
      </span>
    );
  }
  return (
    <span
      title={logo.title}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-stone-200"
      style={{ background: "#ffffff" }}
    >
      <svg role="img" aria-label={logo.title} viewBox="0 0 24 24" className="h-6 w-6" fill={logo.hex}>
        <path d={logo.path} />
      </svg>
    </span>
  );
}
