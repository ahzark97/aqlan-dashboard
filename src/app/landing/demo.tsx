"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ChartColumn, House, LayoutDashboard, ReceiptText, Wallet, Wrench } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { TILE_STYLE } from "@/components/building";
import { BillIcon } from "@/components/ledger";
import { LogoMark } from "@/components/logo";
import type { RoomStatus } from "@/lib/rooms";

// Everything here is made-up sample data: no real kos, no real tenants.

type DemoRoom = {
  code: string;
  floor: number;
  status: RoomStatus;
  tenant?: string;
  couple?: boolean;
  rent?: number;
  due?: string;
  late?: number;
};

const ROOMS: DemoRoom[] = [
  { code: "3-1", floor: 3, status: "terisi", tenant: "Rina", rent: 1800000, due: "5 Jan" },
  { code: "3-2", floor: 3, status: "terisi", tenant: "Laras", rent: 1800000, due: "12 Jan" },
  { code: "3-3", floor: 3, status: "kosong" },
  { code: "3-4", floor: 3, status: "dipesan", tenant: "Nadia", rent: 1800000, due: "1 Feb" },
  { code: "2-1", floor: 2, status: "terisi", tenant: "Sari & Budi", couple: true, rent: 2200000, due: "3 Jan", late: 2 },
  { code: "2-2", floor: 2, status: "terisi", tenant: "Dewi", rent: 1800000, due: "20 Jan" },
  { code: "2-3", floor: 2, status: "perbaikan" },
  { code: "2-4", floor: 2, status: "terisi", tenant: "Ayu", rent: 1800000, due: "8 Jan" },
  { code: "1-1", floor: 1, status: "terisi", tenant: "Putri", rent: 1800000, due: "15 Jan" },
  { code: "1-2", floor: 1, status: "kosong" },
  { code: "1-3", floor: 1, status: "keluarga" },
];

// Money in the sample screens is blurred: visitors see the layout, not figures.
function Blur({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="select-none blur-[5px]">
      {children}
    </span>
  );
}

const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");

// Little stars around the roof: left %, top px, size px, delay s.
const SPARKLES = [[4, 6, 14, 0], [20, -14, 10, 1.4], [38, -4, 8, 2.6], [70, -16, 12, 0.8], [86, -2, 9, 2], [97, 14, 14, 3.1]];

export function DemoHouse() {
  const t = useT();
  const house = useRef<HTMLDivElement>(null);
  // A quick wobble when a room is tapped, on top of the slow one in the CSS.
  const wobble = () => {
    if (document.documentElement.hasAttribute("data-still") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    house.current?.animate([0, -1.4, 1.2, -0.8, 0.4, 0].map((r) => ({ transform: `rotate(${r}deg)` })), { duration: 450, easing: "ease-in-out" });
  };
  const [pick, setPick] = useState("2-1");
  const [sent, setSent] = useState(false);
  const room = ROOMS.find((r) => r.code === pick)!;
  const label: Record<RoomStatus, string> = {
    terisi: t("Terisi", "Occupied"),
    kosong: t("Kosong", "Empty"),
    dipesan: t("Dipesan", "Booked"),
    perbaikan: t("Perbaikan", "Repair"),
    keluarga: t("Keluarga", "Family"),
  };

  // The tapped room, like the room page in the app. Every room is also drawn
  // hidden (reminder sent) in the same grid cell, so the card always has the
  // tallest room's height and never jumps when another room is tapped.
  const card = (r: DemoRoom, done: boolean) => (
    <div className="h-full rounded-2xl bg-white p-4 text-stone-900 shadow-xl ring-1 ring-stone-200">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-lg font-bold">
          {t("Kamar", "Room")} {r.code}
        </p>
        <span className={"rounded-full px-2.5 py-0.5 text-xs font-semibold " + TILE_STYLE[r.status]}>{label[r.status]}</span>
      </div>
      {r.tenant ? (
        <>
          <p className="mt-1 text-sm text-stone-600">
            {r.tenant}
            {r.couple && ` · ${t("pasutri, buku nikah tersimpan", "couple, marriage book on file")}`}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">
              <span className="font-semibold tabular-nums"><Blur>{rp(r.rent!)}</Blur></span>
              <span className="text-stone-600">
                {" · "}
                {r.late
                  ? t(`telat ${r.late} hari`, `${r.late} days late`)
                  : r.status === "dipesan"
                    ? t(`masuk ${r.due}`, `moves in ${r.due}`)
                    : t(`jatuh tempo ${r.due}`, `due ${r.due}`)}
              </span>
            </p>
            {r.status === "terisi" && !done && (
              <button
                type="button"
                onClick={() => setSent(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#1f7a4d] px-4 text-sm font-semibold text-snow hover:bg-[#19653f]"
              >
                {t("Kirim pengingat", "Send reminder")}
              </button>
            )}
          </div>
          {r.status === "dipesan" && (
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {[
                [t("DP", "Down payment"), "Rp600.000", t("diterima 14 Des", "received 14 Dec"), "text-emerald-700"],
                [t("Deposit", "Deposit"), "Rp500.000", t("dibayar saat masuk", "due at move-in"), "text-gold-700"],
                [t("Sisa bulan pertama", "Rest of first month"), "Rp1.200.000", t("jatuh tempo 1 Feb", "due 1 Feb"), "text-stone-600"],
                [t("Kunci", "Keys"), t("Pintu + safe", "Door + safe"), t("diserahkan saat masuk", "handed over at move-in"), "text-stone-600"],
              ].map(([k, v, note, tone]) => (
                <div key={k} className="rounded-lg bg-stone-50 p-2 ring-1 ring-stone-100">
                  <dt className="text-xs text-stone-500">{k}</dt>
                  <dd className="font-semibold tabular-nums">{v}</dd>
                  <dd className={"text-xs font-semibold " + tone}>{note}</dd>
                </div>
              ))}
            </dl>
          )}
          {r.status === "terisi" && (
            <div className="mt-3 rounded-xl bg-wa-wall p-2.5">
              <p className="mb-1.5 text-xs font-semibold text-stone-600">
                {done ? t("Terkirim lewat WhatsApp", "Sent on WhatsApp") : t("Draf pesan, siap dikirim", "Draft message, ready to send")}
              </p>
              <p
                className={
                  "ml-auto max-w-[19rem] rounded-2xl rounded-tr-sm bg-wa-bubble px-3 py-2 text-sm leading-relaxed text-wa-ink shadow-sm transition-opacity " +
                  (done ? "" : "opacity-60")
                }
              >
                {t(`Halo Kak ${r.tenant!.split(" ")[0]}, ini pengingat sewa kamar ${r.code} sebesar `, `Hi ${r.tenant!.split(" ")[0]}, a reminder for room ${r.code} rent of `)}
                <Blur>{rp(r.rent!)}</Blur>
                {t(`, jatuh tempo ${r.due}. Terima kasih 🙏`, `, due ${r.due}. Thank you 🙏`)}
                <span className="mt-0.5 block text-right text-xs opacity-60">{done ? "✓✓" : "…"}</span>
              </p>
            </div>
          )}
        </>
      ) : (
        <div className="mt-1 text-sm text-stone-600">
          {r.status === "kosong" ? (
            <>
              <p>{t("Siap disewakan. Tambah penghuni langsung dari sini:", "Ready to rent. Add a tenant right from here:")}</p>
              <div aria-hidden="true" className="mt-3 space-y-2">
                {[
                  [t("Nama penghuni", "Tenant name"), t("Contoh: Intan", "e.g. Intan")],
                  [t("Mulai sewa", "Starts"), "1 Jan 2027"],
                  [t("Sewa / DP / deposit", "Rent / down payment / deposit"), "Rp1.800.000 · Rp600.000 · Rp500.000"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg px-3 py-1.5 ring-1 ring-stone-200">
                    <span className="block text-xs text-stone-500">{k}</span>
                    <span className="text-stone-400">{v}</span>
                  </div>
                ))}
                <span className="inline-flex min-h-10 items-center rounded-lg bg-brand px-4 font-semibold text-cream">{t("+ Tambah penghuni", "+ Add tenant")}</span>
              </div>
            </>
          ) : r.status === "perbaikan" ? (
            <>
              <p>{t("Sedang diperbaiki, tidak ditawarkan dulu.", "Under repair, not offered for now.")}</p>
              <ul className="mt-3 space-y-2">
                {[
                  [t("Shower bocor", "Leaking shower"), t("Dilaporkan petugas kebersihan, 20 Des", "Reported by the cleaner, 20 Dec"), "bg-red-50 text-red-700"],
                  [t("Tukang dijadwalkan", "Plumber booked"), t("23 Des · biaya dicatat", "23 Dec · cost recorded"), "bg-gold-50 text-gold-700"],
                  [t("Biaya masuk laporan", "Cost goes to the report"), t("Tercatat di Fasilitas dan Laporan", "Logged in Facilities and the report"), "bg-stone-100 text-stone-700"],
                ].map(([k, v, tone]) => (
                  <li key={k} className={"rounded-lg px-3 py-2 " + tone}>
                    <span className="block font-semibold">{k}</span>
                    <span className="text-xs">{v}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p>{t("Dipakai keluarga, tidak disewakan.", "Used by family, not for rent.")}</p>
              <ul className="mt-3 space-y-2">
                {[
                  t("Tidak dibuatkan tagihan sewa.", "No rent bills are made."),
                  t("Tidak dihitung di tingkat hunian.", "Not counted in occupancy."),
                  t("Fasilitas dan kunci tetap tercatat.", "Facilities and keys are still tracked."),
                  t("Bisa dibuka untuk disewakan lagi kapan saja.", "Can be opened for rent again at any time."),
                ].map((x) => (
                  <li key={x} className="rounded-lg bg-stone-50 px-3 py-2 ring-1 ring-stone-100">
                    {x}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full max-w-md">
      <div ref={house} className="moves house-shake relative">
      {SPARKLES.map(([left, top, size, delay]) => (
        <svg key={left} aria-hidden="true" viewBox="0 0 24 24" className={"moves sparkle pointer-events-none absolute fill-brass-light " + (left % 4 ? "hidden sm:block" : "")} style={{ left: `${left}%`, top, width: size, height: size, animationDelay: `-${delay}s` }}>
          <path d="M12 0c1 7 4 11 12 12-8 1-11 5-12 12C11 17 8 13 0 12 8 11 11 7 12 0Z" />
        </svg>
      ))}
      <div className="relative h-16">
        <svg aria-hidden="true" viewBox="0 0 200 40" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <polygon points="0,40 100,1 200,40" className="fill-map-roof" />
          <polyline points="0.5,39.5 100,1 199.5,39.5" fill="none" className="stroke-map-ridge" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span aria-hidden="true" className="absolute bottom-1.5 left-1/2 -translate-x-1/2">
          <span className="moves twinkle absolute -inset-1.5 rounded-2xl bg-gold-400/50 blur-md" />
          <LogoMark className="relative h-9 w-9" inverted />
        </span>
      </div>
      <div className="mx-[2.5%] border-x-2 border-map-facade-edge bg-map-facade px-3 pb-3 pt-3">
        {[3, 2, 1].map((floor, i) => (
          <div key={floor}>
            {i > 0 && <span aria-hidden="true" className="my-2.5 block h-1 rounded-full bg-map-slab" />}
            <ul className="grid grid-cols-4 gap-2" aria-label={t(`Lantai ${floor}`, `Floor ${floor}`)}>
              {ROOMS.filter((r) => r.floor === floor).map((r) => (
                <li key={r.code}>
                  <button
                    type="button"
                    onClick={() => {
                      setPick(r.code);
                      setSent(false);
                      wobble();
                    }}
                    aria-pressed={pick === r.code}
                    className={
                      "relative isolate flex h-14 w-full flex-col items-center justify-center rounded-lg font-display text-sm font-bold transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500 " +
                      TILE_STYLE[r.status] +
                      (pick === r.code ? " ring-[3px] ring-gold-400 ring-offset-2 ring-offset-map-facade" : "")
                    }
                  >
                    {r.status === "terisi" && (
                      <span aria-hidden="true" className="moves twinkle absolute inset-0 -z-10 rounded-lg bg-gold-300/20" style={{ animationDelay: `-${(r.floor * 1.9 + Number(r.code.slice(-1)) * 1.3) % 5}s` }} />
                    )}
                    {r.code}
                    {r.late && <span aria-hidden="true" className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500" />}
                    <span className="sr-only">, {label[r.status]}</span>
                  </button>
                </li>
              ))}
              {floor === 1 && (
                <li aria-hidden="true" className="flex items-end justify-center">
                  <span className="block h-14 w-[52%] rounded-t-full border-[3px] border-map-door-frame bg-map-door" />
                </li>
              )}
            </ul>
          </div>
        ))}
      </div>
      </div>
      <div aria-hidden="true">
        <div className="h-2 bg-map-pavement" />
        <div className="h-3 rounded-b-xl bg-map-grass" />
      </div>

      <div className="mt-4 grid">
        {ROOMS.map((r) => (
          <div key={r.code} aria-hidden="true" className="invisible [grid-area:1/1]">
            {card(r, true)}
          </div>
        ))}
        <div aria-live="polite" className="[grid-area:1/1]">
          {card(room, sent)}
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-air-soft/85">{t("Coba ketuk kamar lain. Data contoh.", "Tap another room. Sample data.")}</p>
    </div>
  );
}

// "Screenshots": small working views of four pages, with sample data.
export function DemoScreens() {
  const t = useT();
  const tabs = [
    { id: "dash", label: "Dashboard", icon: LayoutDashboard },
    { id: "pay", label: t("Pembayaran", "Payments"), icon: Wallet },
    { id: "bill", label: t("Bill", "Building costs"), icon: ReceiptText },
    { id: "fac", label: t("Fasilitas", "Facilities"), icon: Wrench },
    { id: "report", label: t("Laporan", "Reports"), icon: ChartColumn },
    { id: "kos", label: t("Kos Saya", "My Kos"), icon: House },
  ] as const;
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("dash");
  const list = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  // The lamp slides to the chosen tab, and its light falls on the screen below.
  // Measured after every render, as the labels change width with the language.
  useEffect(() => {
    const el = list.current!;
    const place = () => {
      const on = el.querySelector<HTMLElement>('[aria-selected="true"]')!;
      el.style.setProperty("--x", on.offsetLeft + "px");
      el.style.setProperty("--y", on.offsetTop + "px");
      el.style.setProperty("--w", on.offsetWidth + "px");
      el.style.setProperty("--h", on.offsetHeight + "px");
      const a = on.getBoundingClientRect();
      const b = stage.current!.getBoundingClientRect();
      const mid = a.left + a.width / 2 - b.left;
      stage.current!.style.setProperty("--x", Math.max(40, Math.min(b.width - 40, mid)) + "px");
      requestAnimationFrame(() => el.setAttribute("data-lit", ""));
    };
    place();
    const sized = new ResizeObserver(place);
    sized.observe(el);
    return () => sized.disconnect();
  });

  // The mouse is a small torch: it lights the edges of the tabs near it.
  const torch = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    for (const b of e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")) {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--mx", e.clientX - r.left + "px");
      b.style.setProperty("--my", e.clientY - r.top + "px");
    }
  };

  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex((x) => x.id === tab);
    const last = tabs.length - 1;
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setTab(tabs[to].id);
    e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[to].focus();
  };

  return (
    <div>
      <div
        ref={list}
        role="tablist"
        aria-label={t("Tampilan aplikasi", "App views")}
        onPointerMove={torch}
        onKeyDown={arrows}
        className="lamp-tabs relative isolate mx-auto grid max-w-4xl grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:justify-center"
      >
        <span className="lamp" aria-hidden="true">
          <span key={tab} className="lamp-light" />
        </span>
        {tabs.map((x) => (
          <button
            key={x.id}
            role="tab"
            type="button"
            aria-selected={tab === x.id}
            tabIndex={tab === x.id ? 0 : -1}
            onClick={() => setTab(x.id)}
            className={
              "lamp-tab flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-2 text-xs font-semibold sm:min-h-11 sm:flex-row sm:gap-2 sm:whitespace-nowrap sm:rounded-full sm:px-3.5 sm:text-sm " +
              (tab === x.id ? "text-cream" : "text-stone-700")
            }
          >
            <x.icon className="lamp-icon h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
            {x.label}
          </button>
        ))}
      </div>

      <div ref={stage} className="lamp-stage relative isolate mx-auto mt-6 max-w-3xl">
      <span className="lamp-pool" aria-hidden="true" />
      <div role="tabpanel" className="relative overflow-hidden rounded-[1.75rem] bg-stone-100 p-2 shadow-2xl ring-1 ring-stone-200 sm:p-3">
        <span className="lamp-edge" aria-hidden="true" />
        <div className="flex items-center gap-1.5 px-2 pb-2" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-gold-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <LogoMark className="ml-2 h-5 w-5" />
          <span className="truncate text-xs text-stone-500">kozin.id</span>
        </div>
        {/* All four views share one grid cell; the hidden ones keep their space,
            so the panel is always as tall as the tallest view and never jumps. */}
        <div className="grid grid-cols-[minmax(0,1fr)] rounded-2xl bg-white p-4 text-stone-900 sm:p-6">
          <div className={"[grid-area:1/1] " + (tab === "dash" ? "" : "invisible")} aria-hidden={tab !== "dash"}>
            <div className="space-y-4">
              <p className="font-display text-xl font-bold">Dashboard</p>
              {/* the slim kos card from the setup guide (sample kos) */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-stone-50 px-3 py-2.5 ring-1 ring-stone-200">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand font-display text-sm font-bold text-cream">KM</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-sm font-bold">Kost Melati</span>
                  <span className="block text-xs text-stone-500">{t("Kos · sewa per kamar", "Boarding house · by the room")}</span>
                </span>
                <span className="flex gap-1.5">
                  <span className="rounded-full bg-cat-pay px-2.5 py-1 text-xs font-semibold text-cat-pay-ink">{t("Putri", "Women")}</span>
                  <span className="rounded-full bg-cat-online px-2.5 py-1 text-xs font-semibold text-cat-online-ink">{t("Pasutri", "Couples")}</span>
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  [t("Kamar terisi", "Occupied"), "6/10"],
                  [t("Pemasukan Des", "Dec income"), "Rp9,9 jt"],
                  [t("Bill gedung", "Building bills"), "Rp3,7 jt"],
                  [t("Tunggakan", "Arrears"), "Rp2,5 jt"],
                ].map(([k, v], i) => (
                  <div key={k} className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-100">
                    <dt className="text-xs text-stone-500">{k}</dt>
                    <dd className={"font-display text-lg font-bold tabular-nums " + (i === 3 ? "text-red-700" : "")}>{i === 0 ? v : <Blur>{v}</Blur>}</dd>
                  </div>
                ))}
              </dl>
              <div className="rounded-xl bg-red-50 p-3 text-sm text-red-900 ring-1 ring-red-100">
                {t("Perlu ditagih: Sari & Budi, kamar 2-1, telat 2 hari.", "To collect: Sari & Budi, room 2-1, 2 days late.")}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl p-3 ring-1 ring-stone-100">
                  <p className="text-sm font-semibold">{t("Jatuh tempo minggu ini", "Due this week")}</p>
                  <ul className="mt-2 space-y-2 text-sm">
                    {[
                      ["2-1", "Sari & Budi", t("3 Jan · telat", "3 Jan · late"), "text-red-700"],
                      ["3-1", "Rina", "5 Jan", "text-stone-600"],
                      ["2-4", "Ayu", "8 Jan", "text-stone-600"],
                    ].map(([code, name, when, tone]) => (
                      <li key={code} className="flex items-center justify-between gap-2">
                        <span>
                          <span className="font-semibold">{code}</span> · {name}
                        </span>
                        <span className={"shrink-0 font-semibold " + tone}>{when}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl p-3 ring-1 ring-stone-100">
                  <p className="text-sm font-semibold">{t("Kabar terbaru", "Latest")}</p>
                  <ul className="mt-2 space-y-2 text-sm text-stone-700">
                    <li>{t("Nadia booking kamar 3-4, DP diterima.", "Nadia booked room 3-4, down payment received.")}</li>
                    <li>{t("Tamu Dewi (2-2), 2 malam, dibayar di muka.", "Dewi's guest (2-2), 2 nights, paid upfront.")}</li>
                    <li>{t("Shower kamar 2-3 dicatat perlu perbaikan.", "Room 2-3 shower logged for repair.")}</li>
                  </ul>
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold">{t("Jalan pintas", "Shortcuts")}</p>
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    [t("Tagih sewa", "Collect rent"), "bg-cat-pay text-cat-pay-ink", "M3 7h18v12H3zM3 11h18M7 15h3"],
                    [t("Tambah penghuni", "Add a tenant"), "bg-cat-online text-cat-online-ink", "M9 8a3 3 0 1 0 0 .01M3 19a6 6 0 0 1 12 0M18 8v6M15 11h6"],
                    [t("Isi token listrik", "Top up electricity"), "bg-cat-power text-cat-power-ink", "M13 2 4 14h7l-1 8 9-12h-7l1-8Z"],
                    [t("Chat penjaga", "Chat caretaker"), "bg-cat-net text-cat-net-ink", "M21 12a8 8 0 0 1-12 7l-5 1 1-4a8 8 0 1 1 16-4Z"],
                    [t("Barang rusak", "Repairs"), "bg-cat-water text-cat-water-ink", "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4Z"],
                    [t("Bayar bill gedung", "Pay building bills"), "bg-cat-other text-cat-other-ink", "M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2ZM9 8h6M9 12h6"],
                  ].map(([label, tone, d]) => (
                    <li key={label} className="flex items-center gap-2 rounded-xl p-2 ring-1 ring-stone-100">
                      <span className={"flex h-7 w-7 shrink-0 items-center justify-center rounded-lg " + tone}>
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d={d} />
                        </svg>
                      </span>
                      <span className="truncate text-xs font-semibold">{label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          <div className={"[grid-area:1/1] " + (tab === "pay" ? "" : "invisible")} aria-hidden={tab !== "pay"}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-xl font-bold">{t("Pembayaran Desember", "December payments")}</p>
              <p className="text-sm text-stone-500">
                {t("Diterima", "Received")} <span className="font-semibold text-emerald-700"><Blur>Rp9,9 jt</Blur></span> · {t("belum", "open")}{" "}
                <span className="font-semibold text-red-700"><Blur>Rp2,5 jt</Blur></span>
              </p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                [t("Lunas", "Paid"), "7", "bg-emerald-50 text-emerald-700 ring-emerald-100"],
                [t("Belum bayar", "Unpaid"), "2", "bg-red-50 text-red-700 ring-red-100"],
                [t("Booking", "Booked"), "1", "bg-gold-50 text-gold-700 ring-gold-100"],
              ].map(([k, v, tone]) => (
                <div key={k} className={"rounded-xl p-2 ring-1 " + tone}>
                  <p className="font-display text-lg font-bold tabular-nums">{v}</p>
                  <p className="text-xs font-semibold">{k}</p>
                </div>
              ))}
            </div>
            <ul className="mt-2 divide-y divide-stone-100">
              {[
                ["2-1", "Sari & Budi", "Rp2.200.000", t("Terlambat 2 hari · kirim pengingat WA", "2 days late · send WhatsApp reminder"), "text-red-700"],
                ["2-4", "Ayu", "Rp1.800.000", t("Kurang bayar · sisa dicatat", "Paid short · balance recorded"), "text-gold-700"],
                ["3-4", "Nadia", "Rp600.000", t("DP booking diterima · masuk 1 Feb", "Booking down payment received · moves in 1 Feb"), "text-emerald-700"],
                ["2-2", "Dewi", "Rp100.000", t("Tamu 2 malam · dibayar sebelum menginap", "Guest, 2 nights · paid before the stay"), "text-emerald-700"],
                ["1-1", "Putri", "Rp1.800.000", t("Lunas 2 Des", "Paid 2 Dec"), "text-emerald-700"],
                ["3-2", "Laras", "Rp500.000", t("Deposit disimpan · dikembalikan saat keluar", "Deposit held · returned at move-out"), "text-stone-600"],
              ].map(([code, name, amount, status, tone]) => (
                <li key={code + amount} className="flex items-center gap-3 py-2.5">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 font-display text-sm font-bold text-emerald-800">{code}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{name}</p>
                    <p className={"text-sm font-semibold " + tone}>{status}</p>
                  </div>
                  <span className="font-display font-bold tabular-nums"><Blur>{amount}</Blur></span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 ring-1 ring-emerald-100">
              <span>{t("2 penghuni belum bayar bulan ini", "2 tenants haven't paid this month")}</span>
              <span className="shrink-0 rounded-lg bg-[#1f7a4d] px-3 py-1.5 font-semibold text-snow">{t("Kirim pengingat WA", "Send WA reminder")}</span>
            </div>
          </div>
          <div className={"[grid-area:1/1] " + (tab === "bill" ? "" : "invisible")} aria-hidden={tab !== "bill"}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-xl font-bold">{t("Bill Desember", "December bills")}</p>
              <p className="text-sm text-stone-500">
                {t("Total", "Total")} <span className="font-semibold text-stone-800"><Blur>Rp3.745.000</Blur></span>
              </p>
            </div>
            <ul className="mt-3 space-y-2">
              {[
                ["gaji_penjaga", t("Gaji penjaga", "Caretaker's pay"), "Rp1.500.000", t("Lunas · tiap tanggal 1", "Paid · every 1st")],
                ["listrik_gedung", t("Listrik gedung", "Building power"), "Rp1.250.000", t("Lunas", "Paid")],
                ["lainnya", t("Servis AC, 4 unit", "AC service, 4 units"), "Rp400.000", t("Lunas · berikutnya Apr", "Paid · next in Apr")],
                ["internet", "Internet", "Rp385.000", t("3 hari lagi", "In 3 days")],
                ["air_pam", t("Air PAM", "Water"), "Rp210.000", t("Lunas", "Paid")],
                ["layanan_online", t("Domain website", "Website domain"), "Rp180.000", t("Tahunan · Maret", "Yearly · March")],
              ].map(([cat, name, amount, note]) => (
                <li key={name} className="flex items-center gap-3 rounded-xl p-2 ring-1 ring-stone-100">
                  <span aria-hidden="true">
                    <BillIcon category={cat} />
                  </span>
                  <p className="min-w-0 flex-1 font-semibold">{name}</p>
                  <div className="text-right">
                    <p className="font-display font-bold tabular-nums"><Blur>{amount}</Blur></p>
                    <p className="text-xs text-stone-500">{note}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-3 rounded-xl bg-gold-50 p-3 text-sm text-gold-700 ring-1 ring-gold-100">
              {t("Internet jatuh tempo 3 hari lagi. Bill yang telat ikut masuk email harian.", "Internet is due in 3 days. Overdue bills go into the daily email.")}
            </div>
          </div>
          <div className={"[grid-area:1/1] " + (tab === "fac" ? "" : "invisible")} aria-hidden={tab !== "fac"}>
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-display text-xl font-bold">{t("Kamar 2-3", "Room 2-3")}</p>
                <p className="text-sm text-stone-500">{t("6 dari 22 barang", "6 of 22 items")}</p>
              </div>
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-red-50 p-3 text-sm text-red-900 ring-1 ring-red-100">
                <span className="font-semibold">{t("Perlu tindakan", "Needs action")}</span>
                <span className="min-w-0 flex-1 truncate">{t("Shower bocor · foto dari penjaga, menunggu tukang", "Leaking shower · photo from caretaker, waiting for a fixer")}</span>
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  ["ac", t("AC 3/4 PK", "AC 3/4 HP"), t("Servis 14 Jan", "Service 14 Jan"), "bg-gold-50 text-gold-700 ring-gold-100"],
                  ["shower", "Shower", t("Perbaikan", "Repair"), "bg-red-50 text-red-700 ring-red-100"],
                  ["kasur-rebonit", t("Kasur 200 x 120", "Mattress 200 x 120"), t("Baik", "Good"), "bg-emerald-50 text-emerald-700 ring-emerald-100"],
                  ["meteran-listrik-token", t("Meteran token", "Power meter"), t("No. 45012… · salin", "No. 45012… · copy"), "bg-stone-100 text-stone-700 ring-stone-200"],
                  ["lemari", t("Lemari + safe", "Wardrobe + safe"), t("Baik", "Good"), "bg-emerald-50 text-emerald-700 ring-emerald-100"],
                  ["router-wifi", "Router WiFi", t("Area bersama", "Shared area"), "bg-stone-100 text-stone-700 ring-stone-200"],
                ].map(([photo, name, note, tone]) => (
                  <li key={photo} className="overflow-hidden rounded-xl bg-stone-50 ring-1 ring-stone-200 transition-transform hover:-translate-y-0.5">
                    {/* eslint-disable-next-line @next/next/no-img-element -- small static product shots */}
                    <img src={`/facilities/${photo}.webp`} alt="" loading="lazy" className="aspect-[4/3] w-full bg-[#ecebe7] object-cover" />
                    <div className="px-3 pb-3 pt-2">
                      <p className="truncate text-sm font-semibold">{name}</p>
                      <span className={"mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ring-1 " + tone}>{note}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className={"[grid-area:1/1] " + (tab === "report" ? "" : "invisible")} aria-hidden={tab !== "report"}>
            <DemoReport />
          </div>
          <div className={"[grid-area:1/1] " + (tab === "kos" ? "" : "invisible")} aria-hidden={tab !== "kos"}>
            <DemoKos />
          </div>
        </div>
      </div>
      </div>
      <p className="mt-3 text-center text-xs text-stone-500">{t("Tampilan contoh dengan data contoh. Nominal uang disamarkan.", "Sample views with sample data. Amounts are blurred.")}</p>
    </div>
  );
}

// Laporan: month picker, the month in three numbers, rent per room,
// rooms occupied per month, and the CSV downloads.
function DemoReport() {
  const t = useT();
  const rented = ROOMS.filter((r) => r.rent);
  const max = Math.max(...rented.map((r) => r.rent ?? 0));
  const months: [string, number][] = [["Jul", 6], ["Agu", 7], ["Sep", 7], ["Okt", 8], ["Nov", 8], ["Des", 7]];
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-display text-xl font-bold">{t("Laporan Keuangan", "Financial Report")}</p>
        <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-1 py-1 text-xs font-semibold text-stone-700 ring-1 ring-stone-200">
          <span className="px-1.5 text-stone-400">‹</span>2026<span className="px-1.5 text-stone-400">›</span>
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {[
          [t("Pemasukan", "Income"), "Rp168.400.000", "bg-cat-pay text-cat-pay-ink"],
          [t("Pengeluaran", "Expenses"), "Rp44.900.000", "bg-cat-other text-cat-other-ink"],
          [t("Bersih", "Net"), "Rp123.500.000", "bg-cat-online text-cat-online-ink"],
        ].map(([label, value, tone]) => (
          <div key={label} className={"rounded-xl p-3 " + tone}>
            <dt className="text-xs font-semibold">{label}</dt>
            <dd className="mt-1 font-display text-base font-bold tabular-nums sm:text-lg"><Blur>{value}</Blur></dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm font-semibold">{t("Pemasukan per kamar 2026", "Income per room 2026")}</p>
          <ul className="mt-2 space-y-1.5">
            {rented.map((r) => (
              <li key={r.code} className="flex items-center gap-2 text-sm">
                <span className="w-8 shrink-0 font-display font-bold tabular-nums">{r.code}</span>
                <span className="h-2.5 flex-1 rounded-full bg-stone-100">
                  <span className="block h-2.5 rounded-full" style={{ width: `${((r.rent ?? 0) / max) * 100}%`, background: `color-mix(in oklab, var(--color-chart-1) ${Math.round(35 + 65 * ((r.rent ?? 0) / max))}%, var(--color-stone-100))` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">{t("Kamar terisi per bulan", "Rooms occupied per month")}</p>
          <div className="mt-2 flex h-40 items-end gap-2 border-b border-stone-200 pb-1">
            {months.map(([m, n]) => (
              <div key={m} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[11px] font-semibold tabular-nums text-stone-600">{n}</span>
                <span className="w-full rounded-t-md" style={{ height: `${(n / 9) * 120}px`, background: `color-mix(in oklab, var(--color-chart-5) ${Math.round(35 + 65 * (n / 9))}%, var(--color-stone-100))` }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-2">
            {months.map(([m]) => (
              <span key={m} className="flex-1 text-center text-[11px] text-stone-500">{m}</span>
            ))}
          </div>
          <p className="mt-2 text-xs text-stone-500">{t("dari 9 kamar sewaan", "of 9 rentable rooms")}</p>
        </div>
      </div>
      <p className="mt-4 text-sm font-semibold">{t("Unduh untuk Excel", "Download for Excel")}</p>
      <ul className="mt-2 grid gap-2 sm:grid-cols-3">
        {[
          [t("Rincian 2026", "All lines, 2026"), t("Tiap uang masuk dan keluar", "Every money line")],
          [t("Rincian Desember", "All lines, December"), t("Bulan ini saja", "This month only")],
          [t("Ringkasan per bulan 2026", "Monthly summary, 2026"), t("Masuk, keluar, bersih", "In, out, net")],
        ].map(([label, note]) => (
          <li key={label} className="rounded-xl bg-stone-50 p-2.5 ring-1 ring-stone-200">
            <p className="text-sm font-semibold">{label} <span className="text-xs font-normal text-stone-500">CSV</span></p>
            <p className="text-xs text-stone-500">{note}</p>
          </li>
        ))}
      </ul>
      <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 ring-1 ring-emerald-100">
        {t("Deposit dipegang dicatat terpisah, tidak masuk pemasukan.", "Deposits held are listed apart, not counted as income.")}
      </div>
    </div>
  );
}

// Kos Saya: kos card, the building builder, prices, special room price, bank.
function DemoKos() {
  const t = useT();
  const floors: [number, [string, "old" | "new" | "renamed"][]][] = [
    [3, [["3-1", "old"], ["3-2", "old"], ["3-3", "old"], ["3-4", "new"]]],
    [2, [["2-1", "old"], ["2-2", "old"], ["2-3", "old"], ["2-4", "old"]]],
    [1, [["VIP-A", "renamed"], ["1-2", "old"], ["1-3", "old"]]],
  ];
  const tone = { old: "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200", new: "bg-gold-50 text-stone-900 ring-2 ring-gold-300", renamed: "bg-gold-50 text-stone-900 ring-2 ring-gold-400" };
  const price = (label: string, value: string) => (
    <li className="flex justify-between gap-2"><span className="text-stone-600">{label}</span><Blur>{value}</Blur></li>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-[1.2fr_1fr]">
      <ol className="grid grid-cols-4 gap-1.5 sm:col-span-2">
        {[t("Data kos", "Kos details"), t("Kamar per lantai", "Rooms by floor"), t("Harga sewa", "Rent"), t("Rekening", "Account")].map((label, i) => (
          <li key={label}>
            <span className={"block h-1.5 rounded-full " + (i === 1 ? "bg-gold-500" : "bg-emerald-600")} />
            <span className={"mt-1 block text-[11px] font-semibold " + (i === 1 ? "text-stone-900" : "text-stone-500")}>{i + 1}. {label}</span>
          </li>
        ))}
      </ol>
      <div>
        <div className="flex items-center gap-3 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand font-display text-sm font-bold text-cream">KM</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-sm font-bold">Kost Melati</span>
            <span className="block truncate text-xs text-stone-500">{t("Jl. Contoh No. 7 · 7 tahun beroperasi", "Jl. Contoh No. 7 · 7 years running")}</span>
          </span>
          <span className="flex gap-1">
            <span className="rounded-full bg-cat-pay px-2 py-0.5 text-[11px] font-semibold text-cat-pay-ink">{t("Putri", "Women")}</span>
            <span className="rounded-full bg-cat-online px-2 py-0.5 text-[11px] font-semibold text-cat-online-ink">{t("Pasutri", "Couples")}</span>
          </span>
        </div>
        <p className="mt-4 font-display text-lg font-bold">{t("Kamar per lantai", "Rooms by floor")}</p>
        <div className="mx-auto mt-2 h-9 w-[96%] bg-brand [clip-path:polygon(3%_100%,50%_0,97%_100%)]" />
        <div className="space-y-1.5 rounded-md bg-gold-50/60 p-2 ring-1 ring-stone-200">
          <p className="rounded-lg border-2 border-dashed border-gold-300 py-1 text-center text-xs font-bold text-stone-700">+ {t("Tambah lantai", "Add a floor")}</p>
          {floors.map(([n, rooms]) => (
            <div key={n} className="flex items-center gap-1.5 rounded-xl bg-white p-1.5 ring-1 ring-stone-200">
              <span className="w-8 shrink-0 rounded-md bg-brand py-0.5 text-center text-[11px] font-bold text-cream">L{n}</span>
              {rooms.map(([code, kind]) => (
                <span key={code} className={"flex h-14 flex-1 flex-col items-center justify-center rounded-lg text-center " + tone[kind]}>
                  <span className="font-display text-xs font-bold">{code}</span>
                  {kind !== "old" && <span className="text-[11px] font-semibold leading-tight text-gold-700">{kind === "new" ? t("baru", "new") : t("dulu 1-1", "was 1-1")}</span>}
                </span>
              ))}
              {rooms.length < 4 && <span className="flex-1" />}
            </div>
          ))}
        </div>
        <div className="mx-auto h-2 rounded-full bg-emerald-700/70" />
        <p className="mt-2 text-xs text-stone-500">{t("Ketuk kamar untuk ganti kodenya.", "Tap a room to change its code.")}</p>
      </div>
      <div className="space-y-3">
        <div className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
          <p className="text-sm font-semibold">{t("Sewa per bulan", "Rent per month")}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {price(t("Putri", "Women"), "Rp1.800.000")}
            {price(t("Pasutri", "Couples"), "Rp2.200.000")}
          </ul>
        </div>
        <div className="rounded-xl bg-gold-50 p-3 ring-1 ring-gold-200">
          <p className="text-sm font-semibold">{t("Harga khusus · VIP-A", "Special price · VIP-A")}</p>
          <p className="mt-1.5 flex flex-wrap gap-1">
            <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-cream">{t("Kamar mandi dalam", "Own bathroom")}</span>
            <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-cream">{t("Lebih besar", "Bigger")}</span>
          </p>
          <p className="mt-2 text-sm"><Blur>Rp2.400.000</Blur></p>
        </div>
        <div className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
          <p className="text-sm font-semibold">{t("Biaya masuk dan tamu", "Move-in and guest fees")}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {price(t("DP booking", "Booking deposit"), "Rp500.000")}
            {price("Deposit", "Rp1.000.000")}
            {price(t("Tamu menginap / malam", "Overnight guest / night"), "Rp50.000")}
          </ul>
        </div>
        <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-100">
          <p className="font-semibold">{t("Rekening di pesan WhatsApp", "Account in WhatsApp messages")}</p>
          <p className="mt-1 tabular-nums">BCA <Blur>1234567890</Blur> a.n. Kost Melati</p>
        </div>
      </div>
    </div>
  );
}
