"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BedDouble, ChartColumn, Check, CircleCheck, Download, House, LayoutDashboard, Plus, ReceiptText, Undo2, UserPlus, Wallet, Wrench, type LucideIcon } from "lucide-react";
import { BillHero } from "@/app/(app)/bill/bill-hero";
import { TILE_STYLE } from "@/components/building";
import { useLang, useT } from "@/components/lang-provider";
import { BillIcon, RoomBadge, StatusText, SummaryStrip, WhatsAppIcon, buttonPrimary, buttonQuiet } from "@/components/ledger";
import { LogoMark } from "@/components/logo";
import { Pic } from "@/components/pic";
import { WaBubble, WaChat } from "@/components/wa-chat";
import { CONDITIONS, CONDITION_TONE, conditionLabel, type Condition } from "@/lib/facilities";
import { ROOMS, rp, type DemoRoom } from "./demo";

// Seven small working screens of the app around one made-up kos. They share one
// memory: a rent marked paid under Payments is also paid on the Dashboard.
// They use the app's own parts where they can, so they keep looking like it.

export const OPEN_DEMO = "kozin:open-demo"; // the notebook above asks for one of these
export type Tab = "dash" | "rooms" | "pay" | "bill" | "fac" | "report" | "kos";
type Sample = {
  paid: string[]; // rooms whose January rent came in just now
  bills: string[]; // building bills paid
  conditions: Record<string, Condition>; // things in room 2-3
  added: string[]; // rooms added under My Kos
  tenants: Record<string, string>; // people moved in under Rooms
};
const START: Sample = { paid: [], bills: ["penjaga"], conditions: { shower: "perlu_perbaikan" }, added: [], tenants: {} };
type Props = { kos: Sample; change: (patch: Partial<Sample>) => void; go: (tab: Tab) => void };

const TODAY = 5;
const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
const sum = (list: readonly { amount?: number; rent?: number }[]) => list.reduce((n, x) => n + (x.amount ?? x.rent ?? 0), 0);

// "Rp7,8 jt": fits the narrow Dashboard cards. Sample amounts are in steps of
// Rp50.000, so two decimals never round and the cards add up.
const jt = (n: number) => (n ? `Rp${(n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt` : "Rp0");

const DUE = ROOMS.filter((r) => ["2-1", "3-1", "3-2"].includes(r.code)).sort((a, b) => a.code.localeCompare(b.code));
const SETTLED = ROOMS.filter((r) => r.status === "terisi" && !DUE.includes(r));
const TENANTS = DUE.length + SETTLED.length;
const RENTABLE = ROOMS.filter((r) => r.status !== "keluarga").length;

// Every room as it is now: the sample rooms, the added ones, and who moved in.
const NEWCOMERS = ["Intan", "Maya", "Tari", "Vina", "Wulan"];
function roomsNow(kos: Sample): DemoRoom[] {
  const added = [...kos.added].sort().map((code): DemoRoom => ({ code, floor: Number(code[0]), status: "kosong" }));
  return [...ROOMS, ...added].map((r) => (kos.tenants[r.code] ? { ...r, status: "terisi", tenant: kos.tenants[r.code], rent: 1800000, due: "5 Feb" } : r));
}

const BILLS = [
  { id: "penjaga", category: "gaji_penjaga", name: ["Gaji penjaga", "Caretaker's pay"], amount: 1500000, day: 1 },
  { id: "listrik", category: "listrik_gedung", name: ["Listrik gedung", "Building power"], amount: 1250000, day: 4 },
  { id: "internet", category: "internet", name: ["Internet", "Internet"], amount: 400000, day: 8 },
  { id: "air", category: "air_pam", name: ["Air PAM", "Water"], amount: 200000, day: 14 },
  { id: "ac", category: "perawatan", name: ["Servis AC", "AC service"], amount: 400000, day: 20 },
] as const;

const THINGS = [
  { id: "shower", photo: "shower", name: ["Shower", "Shower"], note: ["Bocor, menunggu tukang", "Leaking, plumber booked"] },
  { id: "ac", photo: "ac", name: ["AC 3/4 PK", "AC 3/4 HP"], note: ["Servis 14 Jan", "Service 14 Jan"] },
  { id: "kasur", photo: "kasur-rebonit", name: ["Kasur 200 x 120", "Mattress 200 x 120"], note: ["Dicek 2 Jan", "Checked 2 Jan"] },
  { id: "meteran", photo: "meteran-listrik-token", name: ["Meteran token", "Power meter"], note: ["Nomor siap disalin", "Number ready to copy"] },
  { id: "lemari", photo: "lemari", name: ["Lemari + safe", "Wardrobe + safe"], note: ["Dicek 2 Jan", "Checked 2 Jan"] },
  { id: "meja", photo: "meja", name: ["Meja", "Desk"], note: ["Dicek 2 Jan", "Checked 2 Jan"] },
] as const;

// The title of a screen, like the page titles in the app.
function Head({ pic, title, note }: { pic: string; title: string; note: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-linear-to-br from-emerald-100 to-gold-100 sm:h-14 sm:w-14">
        <Pic name={pic} className="h-9 w-9 sm:h-11 sm:w-11" />
      </span>
      <div className="min-w-0">
        <p className="font-display text-xl font-bold leading-tight tracking-[-0.025em] sm:text-2xl">{title}</p>
        <p className="text-sm text-stone-600">{note}</p>
      </div>
    </div>
  );
}

function Box({ title, action, children, className = "" }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={"slab rounded-2xl bg-white p-4 " + className}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-display text-base font-bold">{title}</p>
        {action}
      </div>
      {children}
    </div>
  );
}

function Dash({ kos, go }: Props) {
  const t = useT();
  const lang = useLang();
  const open = DUE.filter((r) => !kos.paid.includes(r.code));
  const late = open.filter((r) => r.late).length;
  const soon = BILLS.filter((b) => !kos.bills.includes(b.id) && b.day <= TODAY + 7).length;
  const fixes = Object.values(kos.conditions).filter((c) => c !== "tersedia").length;
  const people = TENANTS + Object.keys(kos.tenants).length;
  const settled = people - open.length;
  const billsPaid = kos.bills.length;
  // Added up from the same rooms and costs as the other tabs, so the figures
  // move when something is marked paid.
  const income = sum(roomsNow(kos).filter((r) => r.status === "terisi" && !open.some((o) => o.code === r.code)));
  const costs = sum(BILLS.filter((b) => kos.bills.includes(b.id)));
  const s = (n: number) => (n === 1 ? "" : "s");
  const chips = [
    late > 0 && { to: "pay", tone: "bg-red-100 text-red-800 ring-red-200", text: t(`${late} sewa terlambat`, `${late} late rent`) },
    soon > 0 && { to: "bill", tone: "bg-cat-power text-cat-power-ink ring-gold-200", text: t(`${soon} biaya gedung jatuh tempo minggu ini`, `${soon} bill${s(soon)} due this week`) },
    fixes > 0 && { to: "fac", tone: "bg-cat-water text-cat-water-ink ring-stone-200", text: t(`${fixes} barang perlu tindakan`, `${fixes} item${s(fixes)} to fix`) },
  ].filter(Boolean) as { to: Tab; tone: string; text: string }[];
  const shortcuts: { to: Tab; label: string; Icon: LucideIcon }[] = [
    { to: "pay", label: t("Tagih sewa", "Collect rent"), Icon: Wallet },
    { to: "rooms", label: t("Tambah penghuni", "Add tenant"), Icon: UserPlus },
    { to: "bill", label: t("Bayar biaya gedung", "Pay bills"), Icon: ReceiptText },
    { to: "fac", label: t("Barang rusak", "Repairs"), Icon: Wrench },
  ];
  return (
    <div className="space-y-3">
      <Head pic="panel" title="Dashboard" note={t("Ringkasan Kos Melati, 5 Januari.", "Overview of Kos Melati, 5 January.")} />
      <div className="relative isolate min-h-40 overflow-hidden rounded-2xl bg-chrome p-4 text-cream sm:p-5">
        <Image src="/greeting/morning.webp" alt="" fill sizes="(min-width: 768px) 41rem, 90vw" className="pointer-events-none -z-10 object-cover object-right" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-chrome via-chrome/80 to-chrome/10" />
        <p className="font-display text-xl font-bold sm:text-2xl">{t("Selamat pagi, Ratna", "Good morning, Ratna")}</p>
        <p className="mt-1 text-sm text-chrome-ink">
          {chips.length ? t("Yang perlu diurus hari ini:", "To look at today:") : t("Semua beres hari ini. Tidak ada yang perlu dikejar.", "All clear today. Nothing to chase.")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((c) => (
            <button key={c.to} type="button" onClick={() => go(c.to)} className={"inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold ring-1 hover:brightness-95 " + c.tone}>
              {c.text}
            </button>
          ))}
        </div>
      </div>
      <SummaryStrip
        figures={[
          { label: t("Pemasukan", "Income"), value: jt(income), note: t(`${settled} dari ${people} penghuni lunas`, `${settled} of ${people} tenants paid`) },
          { label: t("Biaya gedung", "Building costs"), value: jt(costs), note: t(`${billsPaid} dari ${BILLS.length} lunas`, `${billsPaid} of ${BILLS.length} paid`) },
          { label: t("Sisa", "Left over"), value: jt(income - costs), note: t("Pemasukan dikurangi biaya gedung", "Income minus bills"), tone: "good" },
          { label: t("Tunggakan", "Arrears"), value: jt(sum(open.filter((r) => r.late))), note: late ? t(`${late} orang terlambat`, `${late} tenant late`) : t("Tidak ada yang terlambat", "Nothing is late"), tone: late ? "alert" : "plain" },
        ]}
      />
      <div className="grid gap-3 md:grid-cols-2">
        <Box title={t("Sewa jatuh tempo minggu ini", "Rent due this week")}>
          <ul className="space-y-2.5">
            {DUE.map((r) => {
              const done = kos.paid.includes(r.code);
              return (
                <li key={r.code} className="flex items-center gap-3">
                  <RoomBadge code={r.code} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.tenant}</span>
                    <span className="block text-sm text-stone-600">{r.due}</span>
                  </span>
                  <StatusText label={done ? "Lunas" : r.late ? "Terlambat" : "Belum bayar"} lang={lang} />
                </li>
              );
            })}
          </ul>
        </Box>
        <Box title={t("Kamar terisi", "Rooms occupied")} action={<p className="font-display text-lg font-bold tabular-nums">{people}<span className="text-stone-500">/{RENTABLE + kos.added.length}</span></p>}>
          <TinyHouse kos={kos} />
        </Box>
      </div>
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {shortcuts.map(({ to, label, Icon }, i) => (
          <li key={to}>
            <button type="button" onClick={() => go(to)} className="slab slab-lift flex min-h-14 w-full items-center gap-2.5 rounded-2xl bg-white px-3 text-left text-sm font-semibold">
              <span className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-xl " + (i % 2 ? "bg-gold-100 text-gold-700" : "bg-emerald-100 text-emerald-800")}>
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Roof and floor line, like the room map in the app.
function Roof({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 40" preserveAspectRatio="none" className={"block w-full overflow-visible " + className}>
      <polygon points="0,40 100,1 200,40" className="fill-map-roof" />
      <polyline points="0.5,39.5 100,1 199.5,39.5" fill="none" className="stroke-map-ridge" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// The kos as a small house, coloured like the room map in the app.
function TinyHouse({ kos }: { kos: Sample }) {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-64 pt-1">
      <Roof className="h-7" />
      <div className="mx-[4%] space-y-1.5 bg-map-facade p-2">
        {[3, 2, 1].map((floor) => {
          const rooms = roomsNow(kos).filter((r) => r.floor === floor);
          return (
            <div key={floor} className="grid grid-cols-5 gap-1">
              {rooms.map((r) => (
                <span key={r.code} className={"flex h-7 items-center justify-center rounded-md text-[11px] font-semibold " + TILE_STYLE[r.status]}>{r.code}</span>
              ))}
              {rooms.length < 5 && <span className={"col-start-5 self-end justify-self-center " + (floor === 1 ? "h-7 w-5 rounded-t-full bg-map-door" : "mb-2 h-3 w-3 rounded-sm bg-map-glass")} />}
            </div>
          );
        })}
      </div>
      <div className="h-1.5 rounded-full bg-emerald-700/60" />
    </div>
  );
}

function Rooms({ kos, change, go }: Props) {
  const t = useT();
  const lang = useLang();
  const [pick, setPick] = useState("2-1");
  const rooms = roomsNow(kos);
  const room = rooms.find((r) => r.code === pick) ?? rooms.find((r) => r.code === "2-1")!;
  const fresh = Boolean(kos.tenants[room.code]);
  const count = (s: DemoRoom["status"]) => rooms.filter((r) => r.status === s).length;
  const isLate = (r: DemoRoom) => Boolean(r.late) && !kos.paid.includes(r.code);
  const owes = DUE.some((r) => r.code === room.code) && !kos.paid.includes(room.code);
  const label: Record<DemoRoom["status"], string> = {
    terisi: t("Terisi", "Occupied"),
    kosong: t("Kosong", "Empty"),
    dipesan: t("Dipesan", "Booked"),
    perbaikan: t("Perbaikan", "Repair"),
    keluarga: t("Keluarga", "Family"),
  };
  const fact = (name: string, value: ReactNode) => (
    <div>
      <dt className="text-xs text-stone-600">{name}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
  const papers = room.couple ? [t("KTP istri", "Wife's KTP"), t("KTP suami", "Husband's KTP"), t("Buku nikah", "Marriage book")] : ["KTP"];
  const moveIn = () => {
    const name = NEWCOMERS.find((n) => !Object.values(kos.tenants).includes(n)) ?? NEWCOMERS[0];
    change({ tenants: { ...kos.tenants, [room.code]: name } });
  };
  const calendar = rooms.filter((r) => r.status === "terisi").sort((a, b) => parseInt(a.due!) - parseInt(b.due!));
  const moveOut = () => change({ tenants: Object.fromEntries(Object.entries(kos.tenants).filter(([code]) => code !== room.code)) });
  return (
    <div className="space-y-3">
      <Head
        pic="rooms"
        title={t("Kamar & Penghuni", "Rooms & Tenants")}
        note={t(`${count("terisi")} dari ${rooms.length - count("keluarga")} kamar terisi. Ketuk kamar untuk rinciannya.`, `${count("terisi")} of ${rooms.length - count("keluarga")} rooms occupied. Tap a room for details.`)}
      />
      <div className="grid items-start gap-3 md:grid-cols-[1.35fr_1fr]">
        <div className="slab rounded-2xl bg-white p-4">
          <Roof className="h-12 md:h-14" />
          <div className="mx-[2%] space-y-1.5 bg-map-facade p-2">
            {[3, 2, 1].map((floor) => {
              const row = rooms.filter((r) => r.floor === floor);
              return (
                <div key={floor} className="grid grid-cols-5 gap-1.5">
                  {row.map((r) => (
                    <button
                      key={r.code}
                      type="button"
                      aria-pressed={r.code === room.code}
                      aria-label={`${t("Kamar", "Room")} ${r.code}, ${label[r.status]}${r.tenant ? ", " + r.tenant : ""}${isLate(r) ? ", " + t("terlambat", "late") : ""}`}
                      onClick={() => setPick(r.code)}
                      className={"relative flex h-14 min-w-0 flex-col items-center justify-center rounded-lg px-px transition-transform hover:-translate-y-0.5 md:h-20 " + TILE_STYLE[r.status] + (r.code === room.code ? " outline-3 outline-offset-1 outline-gold-500" : "")}
                    >
                      <span className="font-display text-sm font-bold tabular-nums md:text-base">{r.code}</span>
                      <span className="hidden w-full truncate text-center text-[11px] tracking-tight md:block lg:text-xs lg:tracking-tight">{r.tenant?.split(" ")[0] ?? label[r.status]}</span>
                      {isLate(r) && <span aria-hidden="true" className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-red-600 ring-2 ring-white" />}
                    </button>
                  ))}
                  {row.length < 5 && (
                    <span aria-hidden="true" className={"col-start-5 self-end justify-self-center " + (floor === 1 ? "h-12 w-8 rounded-t-full bg-map-door md:h-14 md:w-9" : "mb-4 h-6 w-6 rounded bg-map-glass md:mb-6")} />
                  )}
                </div>
              );
            })}
          </div>
          <div aria-hidden="true" className="h-1.5 rounded-full bg-emerald-700/60" />
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-stone-600">
            {(["terisi", "kosong", "dipesan", "perbaikan", "keluarga"] as const).map((s) => (
              <li key={s} className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className={"h-3 w-3 rounded " + TILE_STYLE[s]} />
                {count(s)} {label[s].toLowerCase()}
              </li>
            ))}
          </ul>
        </div>
        <div className="slab flex min-h-[19rem] flex-col rounded-2xl bg-white p-4" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-lg font-bold">{t("Kamar", "Room")} {room.code}</p>
            <span className={"rounded-full px-2.5 py-0.5 text-xs font-semibold " + TILE_STYLE[room.status]}>{label[room.status]}</span>
          </div>
          {room.status === "terisi" ? (
            <>
              <p className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-semibold">{room.tenant}</span>
                <StatusText label={!owes ? "Lunas" : room.late ? "Terlambat" : "Belum bayar"} daysLate={room.late} lang={lang} />
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                {fact(t("Tagihan tiap tanggal", "Billing day"), room.due!.split(" ")[0])}
                {fact(t("Sewa per bulan", "Rent per month"), rp(room.rent!))}
                {fact("Deposit", <span className="text-emerald-700">{t("Disimpan", "Held")}</span>)}
                {fact(t("Tipe", "Type"), room.couple ? t("Pasutri", "Couple") : t("Putri", "Woman"))}
              </dl>
              {room.note && <p className="mt-3 rounded-lg bg-gold-50 px-3 py-2 text-sm text-gold-700 ring-1 ring-gold-200">{t(room.note[0], room.note[1])}</p>}
              <p className="mt-3 text-xs text-stone-600">{t("Dokumen", "Documents")}</p>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {papers.map((x) => (
                  <li key={x} className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {x}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-4">
                {fresh ? (
                  <button type="button" onClick={moveOut} className={buttonQuiet + " w-full"}>
                    <Undo2 className="h-4 w-4" aria-hidden="true" />
                    {t("Batalkan", "Undo")}
                  </button>
                ) : (
                  <button type="button" onClick={() => go("pay")} className={(owes ? buttonPrimary : buttonQuiet) + " w-full"}>
                    {owes ? t("Tagih sewanya", "Collect the rent") : t("Lihat pembayaran", "See payments")}
                  </button>
                )}
              </div>
            </>
          ) : room.status === "kosong" ? (
            <>
              <p className="mt-2 text-sm text-stone-600">{t("Siap disewakan. Isi nama, foto KTP, tanggal masuk, dan deposit. Tagihan pertamanya langsung dibuat.", "Ready to rent. Add the name, KTP photo, move-in date and deposit. The first bill is made right away.")}</p>
              <div className="mt-auto pt-4">
                <button type="button" onClick={moveIn} className={buttonPrimary + " w-full"}>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  {t("Tambah penghuni", "Add a tenant")}
                </button>
              </div>
            </>
          ) : room.status === "dipesan" ? (
            <>
              <p className="mt-1 font-semibold">{room.tenant}</p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                {fact(t("Masuk", "Moves in"), room.due)}
                {fact(t("Sewa per bulan", "Rent per month"), rp(room.rent!))}
                {fact(t("DP booking", "Booking payment"), <span className="text-emerald-700">{t("Diterima", "Received")}</span>)}
                {fact("Deposit", t("Dibayar saat masuk", "Due at move-in"))}
              </dl>
            </>
          ) : room.status === "perbaikan" ? (
            <>
              <p className="mt-2 text-sm text-stone-600">{t("Tidak ditawarkan dulu. Barang yang rusak dan biayanya tercatat di Fasilitas.", "Not offered for now. What's broken, and the cost, is recorded in Facilities.")}</p>
              <div className="mt-auto pt-4">
                <button type="button" onClick={() => go("fac")} className={buttonQuiet + " w-full"}>
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                  {t("Buka Fasilitas", "Open Facilities")}
                </button>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-stone-600">{t("Dipakai keluarga: tidak ada tagihan, dan tidak dihitung di tingkat hunian.", "Used by family: no bills, and not counted in occupancy.")}</p>
          )}
        </div>
      </div>
      <div className="slab rounded-2xl bg-white p-4">
        <p className="font-display font-bold">{t("Tanggal tagihan", "Billing days")}</p>
        <ul className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          {calendar.map((r) => (
            <li key={r.code}>
              <button type="button" onClick={() => setPick(r.code)} className={"flex min-h-12 w-full items-center gap-2 rounded-xl px-1.5 py-1.5 text-left ring-1 md:gap-2.5 md:px-2 " + (r.code === room.code ? "bg-gold-50 ring-gold-500" : "bg-stone-50 ring-stone-200 hover:bg-stone-100")}>
                <span className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 font-display font-bold tabular-nums text-emerald-800">{parseInt(r.due!)}</span>
                <span className="min-w-0 text-sm leading-tight">
                  <span className="block font-semibold">{r.tenant}</span>
                  <span className="block text-xs text-stone-600">{r.code}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Pay({ kos, change }: Props) {
  const t = useT();
  const lang = useLang();
  const [chat, setChat] = useState("2-1");
  const [sent, setSent] = useState<string[]>([]);
  const open = DUE.filter((r) => !kos.paid.includes(r.code));
  const people = TENANTS + Object.keys(kos.tenants).length;
  const late = open.filter((r) => r.late);
  const total = (rows: typeof open) => rp(sum(rows));
  const to = DUE.find((r) => r.code === chat)!;
  const first = to.tenant!.split(" ")[0];
  const receipt = kos.paid.includes(chat);
  const isSent = !receipt && sent.includes(chat);
  return (
    <div className="space-y-3">
      <Head pic="wallet" title={t("Pembayaran", "Payments")} note={t("Tandai lunas, kirim pengingat WhatsApp.", "Mark rent paid, send WhatsApp reminders.")} />
      <SummaryStrip
        figures={[
          { label: t("Terlambat", "Late"), value: total(late), note: late.length ? t(`${late.length} orang`, `${late.length} tenant`) : t("Tidak ada yang terlambat", "Nothing is late"), tone: late.length ? "alert" : "plain" },
          { label: t("Jatuh tempo 7 hari", "Due in 7 days"), value: total(open.filter((r) => !r.late)), note: t(`${open.length - late.length} tagihan`, `${open.length - late.length} bill${open.length - late.length === 1 ? "" : "s"}`) },
          { label: t("Sudah lunas", "Paid"), value: `${people - open.length} / ${people}`, note: open.length ? t("penghuni bulan ini", "tenants this month") : t("Semua sudah bayar. Mantap!", "Everyone has paid. Nice work!"), tone: "good" },
        ]}
      />
      <div className="grid items-start gap-3 md:grid-cols-[1.3fr_1fr]">
        <ul className="slab divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white">
          {DUE.map((r) => {
            const done = kos.paid.includes(r.code);
            return (
              <li key={r.code} className={"px-4 py-3 transition-colors " + (done ? "bg-emerald-50/60" : "")}>
                <div className="flex items-center gap-3">
                  <RoomBadge code={r.code} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate font-semibold">{r.tenant}</p>
                      <span className="font-display font-semibold tabular-nums">{rp(r.rent!)}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm text-stone-600">{r.due === "5 Jan" ? t("Hari ini", "Today") : r.due}</p>
                      <StatusText label={done ? "Lunas" : r.late ? "Terlambat" : "Belum bayar"} daysLate={r.late} lang={lang} />
                    </div>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 md:pl-14">
                  <button
                    type="button"
                    aria-label={(done ? t("Batalkan lunas", "Undo paid") : t("Tandai lunas", "Mark paid")) + ", " + r.tenant}
                    onClick={() => {
                      change({ paid: toggle(kos.paid, r.code) });
                      setChat(r.code);
                    }}
                    className={(done ? buttonQuiet : buttonPrimary) + " px-3.5!"}
                  >
                    {done ? <Undo2 className="h-4 w-4" aria-hidden="true" /> : <CircleCheck className="h-4 w-4" aria-hidden="true" />}
                    {done ? t("Batalkan", "Undo") : t("Tandai lunas", "Mark paid")}
                  </button>
                  {done ? (
                    <span className="text-xs text-emerald-800">{t("Masuk ke Laporan", "Added to Reports")}</span>
                  ) : (
                    <button
                      type="button"
                      aria-label={t("Ingatkan", "Remind") + ", " + r.tenant}
                      onClick={() => {
                        setChat(r.code);
                        if (!sent.includes(r.code)) setSent([...sent, r.code]);
                      }}
                      className={buttonQuiet + " px-3.5!"}
                    >
                      <WhatsAppIcon />
                      {t("Ingatkan", "Remind")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="space-y-3">
          <div aria-live="polite">
            <WaChat
              name={to.tenant!}
              status={receipt ? t("Bukti bayar, siap dikirim", "Receipt, ready to send") : isSent ? t("Terkirim lewat WhatsApp", "Sent on WhatsApp") : t("Draf siap, tinggal Anda kirim", "Draft ready for you to send")}
              className="min-h-60"
            >
              <WaBubble key={chat + receipt + isSent} time="09.41" foot={isSent ? undefined : t("Draf", "Draft")} className={isSent ? "wa-sent" : ""}>
                {receipt ? (
                  <>
                    ✅ {t("Pembayaran diterima", "Payment received")}
                    <br />
                    {t("Kamar", "Room")} {chat} · {to.tenant}
                    <br />
                    {t("Sewa Januari", "January rent")}, {rp(to.rent!)}
                    <br />
                    {t("Status: Lunas", "Status: Paid")}
                  </>
                ) : (
                  <>
                    {t(`Halo Kak ${first}, ini pengingat sewa kamar ${chat} sebesar `, `Hi ${first}, a reminder for room ${chat} rent of `)}
                    {rp(to.rent!)}
                    {t(`, jatuh tempo ${to.due}. Terima kasih 🙏`, `, due ${to.due}. Thank you 🙏`)}
                  </>
                )}
              </WaBubble>
              {isSent && (
                <WaBubble reply time="09.43" className="wa-reply">
                  {t("Baik Kak, saya transfer hari ini 👍", "Okay, I'll transfer it today 👍")}
                </WaBubble>
              )}
            </WaChat>
          </div>
          <ul className="slab space-y-2 rounded-2xl bg-white p-4 text-sm">
            {[...SETTLED, ...roomsNow(kos).filter((r) => kos.tenants[r.code])].map((r) => (
              <li key={r.code} className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span><span className="font-display font-semibold tabular-nums">{r.code}</span> {r.tenant}</span>
                <span className="shrink-0 text-stone-600">{t("tagihan berikutnya", "next bill")} {r.due}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Bill({ kos, change }: Props) {
  const t = useT();
  const paid = BILLS.filter((b) => kos.bills.includes(b.id));
  const open = BILLS.filter((b) => !kos.bills.includes(b.id));
  return (
    <div className="space-y-3">
      <Head pic="receipt" title={t("Biaya gedung", "Building costs")} note={t("Listrik, internet, air, dan gaji penjaga.", "Power, internet, water and the caretaker's pay.")} />
      <BillHero
        nav={<p className="w-full py-1.5 text-center font-display text-base font-semibold">{t("Januari 2027", "January 2027")}</p>}
        paidTotal={sum(paid)}
        unpaidTotal={sum(open)}
        paidCount={paid.length}
        count={BILLS.length}
        missing={0}
        late={open.some((b) => b.day < TODAY)}
        todayDay={TODAY}
        daysInMonth={31}
        strip={BILLS.map((b) => ({ id: b.id, name: t(b.name[0], b.name[1]), category: b.category, dueDay: b.day, paid: kos.bills.includes(b.id), late: !kos.bills.includes(b.id) && b.day < TODAY }))}
        monthShort="Jan"
        t={t}
        money={rp}
        brief
      />
      <ul className="grid gap-2 md:grid-cols-2">
        {BILLS.map((b) => {
          const done = kos.bills.includes(b.id);
          const name = t(b.name[0], b.name[1]);
          return (
            <li key={b.id} className={"slab flex items-center gap-3 rounded-2xl p-2.5 transition-colors " + (done ? "bg-emerald-50" : "bg-white")}>
              <BillIcon category={b.category} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-tight">{name}</span>
                <span className="block text-sm tabular-nums text-stone-600">{rp(b.amount)}</span>
              </span>
              <button
                type="button"
                aria-label={(done ? t("Batalkan lunas", "Undo paid") : t("Catat lunas", "Record paid")) + ", " + name}
                onClick={() => change({ bills: toggle(kos.bills, b.id) })}
                className={(done ? buttonQuiet : buttonPrimary) + " shrink-0 px-3.5!"}
              >
                {done && <Undo2 className="h-4 w-4" aria-hidden="true" />}
                {done ? t("Batalkan", "Undo") : t("Catat lunas", "Record paid")}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Facilities({ kos, change }: Props) {
  const t = useT();
  const lang = useLang();
  const at = (id: string): Condition => kos.conditions[id] ?? "tersedia";
  const wrong = THINGS.filter((x) => at(x.id) !== "tersedia");
  return (
    <div className="space-y-3">
      <Head pic="repairs" title={t("Fasilitas kamar 2-3", "Room 2-3 facilities")} note={t("Ketuk kondisi barang untuk mengubahnya.", "Tap an item's condition to change it.")} />
      <SummaryStrip
        figures={[
          { label: t("Perlu tindakan", "Needs action"), value: wrong.length, note: wrong.length ? wrong.map((x) => t(x.name[0], x.name[1])).join(", ") : t("Semua barang baik", "Every item is in good condition"), tone: wrong.length ? "alert" : "good" },
          { label: t("Terakhir dicek", "Last checked"), value: "2 Jan", note: t("3 hari lalu", "3 days ago") },
          { label: t("Biaya 2027", "Costs 2027"), value: rp(250000), note: t("Perbaikan dan penggantian", "Repairs and replacements") },
        ]}
      />
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {THINGS.map((x) => {
          const now = at(x.id);
          const name = t(x.name[0], x.name[1]);
          const next = CONDITIONS[(CONDITIONS.indexOf(now) + 1) % CONDITIONS.length];
          return (
            <li key={x.id} className="slab flex flex-col overflow-hidden rounded-2xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element -- small static product shots */}
              <img src={`/facilities/${x.photo}.webp`} alt="" loading="lazy" className="aspect-[8/5] w-full bg-[#ecebe7] object-cover" />
              <div className="flex flex-1 flex-col p-3">
                <p className="text-sm font-semibold leading-tight">{name}</p>
                <p className="mb-2 mt-0.5 text-xs text-stone-600">{now === (START.conditions[x.id] ?? "tersedia") ? t(x.note[0], x.note[1]) : t("Baru saja diubah", "Just updated")}</p>
                <button
                  type="button"
                  aria-label={`${name}: ${conditionLabel(now, lang)}. ${t("Ubah ke", "Change to")} ${conditionLabel(next, lang)}`}
                  onClick={() => change({ conditions: { ...kos.conditions, [x.id]: next } })}
                  className={buttonQuiet + " mt-auto w-full"}
                >
                  <span aria-hidden="true" className={"h-2.5 w-2.5 rounded-full " + CONDITION_TONE[now].dot} />
                  <span className={CONDITION_TONE[now].text}>{conditionLabel(now, lang)}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Half a year of made-up figures, in millions: money in, money out, rooms let.
const MONTHS = [
  { m: ["Des", "Dec"], rent: 11.4, guest: 0.6, deposit: 0.5, pay: 1.5, power: 1.25, other: 1, rooms: 6 },
  { m: ["Nov", "Nov"], rent: 14.4, guest: 0.3, deposit: 0, pay: 1.5, power: 1.4, other: 0.9, rooms: 8 },
  { m: ["Okt", "Oct"], rent: 14.4, guest: 0.9, deposit: 0, pay: 1.5, power: 1.4, other: 2.1, rooms: 8 },
  { m: ["Sep", "Sep"], rent: 12.6, guest: 0.3, deposit: 0.5, pay: 1.5, power: 1.2, other: 0.8, rooms: 7 },
  { m: ["Agu", "Aug"], rent: 12.6, guest: 0.4, deposit: 0, pay: 1.5, power: 1.3, other: 0.6, rooms: 7 },
  { m: ["Jul", "Jul"], rent: 10.8, guest: 0.1, deposit: 0, pay: 1.5, power: 1.1, other: 0.6, rooms: 6 },
] as const;
const million = (n: number) => rp(Math.round(n * 1000000));

function Split({ title, parts }: { title: string; parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  return (
    <div>
      <p className="text-sm font-semibold">{title}</p>
      <div aria-hidden="true" className="mt-1.5 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {parts.map((p) => (
          <span key={p.label} className="h-full transition-[width] duration-500" style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
        ))}
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="min-w-0 flex-1 truncate">{p.label}</span>
            <span className="tabular-nums text-stone-600">{Math.round((p.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Report() {
  const t = useT();
  const [pick, setPick] = useState(0);
  const inc = (x: (typeof MONTHS)[number]) => x.rent + x.guest + x.deposit;
  const out = (x: (typeof MONTHS)[number]) => x.pay + x.power + x.other;
  const net = (x: (typeof MONTHS)[number]) => inc(x) - out(x);
  const max = Math.max(...MONTHS.map(inc));
  const best = Math.max(...MONTHS.map(net));
  const now = MONTHS[pick];
  const name = (x: (typeof MONTHS)[number]) => t(x.m[0], x.m[1]);
  return (
    <div className="space-y-3">
      <Head pic="profit" title={t("Laporan Keuangan", "Financial Report")} note={t("Ketuk bulan untuk melihat rinciannya.", "Tap a month to see its details.")} />
      <div className="grid items-start gap-3 md:grid-cols-[1.15fr_1fr]">
        <div className="slab overflow-hidden rounded-2xl bg-white">
          <p className="flex flex-wrap gap-x-4 border-b border-stone-100 px-4 py-3 text-sm text-stone-700">
            {[[t("Pemasukan", "Income"), 1], [t("Pengeluaran", "Expenses"), 2]].map(([label, n]) => (
              <span key={n} className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: `var(--color-chart-${n})` }} />
                {label}
              </span>
            ))}
          </p>
          <ul>
            {MONTHS.map((x, i) => (
              <li key={x.m[1]}>
                <button
                  type="button"
                  aria-pressed={pick === i}
                  onClick={() => setPick(i)}
                  className={"grid min-h-12 w-full grid-cols-[3.25rem_1fr] items-center gap-2 px-4 text-left hover:bg-stone-50 " + (pick === i ? "bg-emerald-50" : "")}
                >
                  <span className={"text-sm " + (pick === i ? "font-bold text-emerald-800" : "font-semibold text-stone-700")}>
                    {name(x)}
                    {net(x) === best && <span className="ml-1 text-gold-500" title={t("Bulan terbaik", "Best month")}>★</span>}
                  </span>
                  <span aria-hidden="true" className="space-y-[2px]">
                    <span className="block h-2.5 rounded-r" style={{ width: `${(inc(x) / max) * 100}%`, background: "var(--color-chart-1)" }} />
                    <span className="block h-2.5 rounded-r" style={{ width: `${(out(x) / max) * 100}%`, background: "var(--color-chart-2)" }} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="slab space-y-4 rounded-2xl bg-white p-4" aria-live="polite">
          <div>
            <p className="font-display text-base font-bold">{t("Rincian", "Details for")} {name(now)} 2026</p>
            <p className="font-display text-2xl font-semibold tabular-nums">{million(net(now))}</p>
            <p className="text-sm text-stone-600">{t("bersih, pemasukan dikurangi pengeluaran", "net, income minus expenses")}</p>
          </div>
          <Split
            title={t("Dari mana uang masuk", "Where money came from")}
            parts={[
              { label: t("Sewa", "Rent"), value: now.rent, color: "var(--color-chart-1)" },
              { label: t("Tamu menginap", "Overnight guests"), value: now.guest, color: "var(--color-chart-3)" },
              { label: t("Potongan deposit", "Deposits kept"), value: now.deposit, color: "var(--color-chart-5)" },
            ]}
          />
          <Split
            title={t("Ke mana uang keluar", "Where money went")}
            parts={[
              { label: t("Gaji penjaga", "Caretaker's pay"), value: now.pay, color: "var(--color-chart-3)" },
              { label: t("Listrik gedung", "Building power"), value: now.power, color: "var(--color-chart-2)" },
              { label: t("Lainnya", "Other"), value: now.other, color: "var(--color-stone-400)" },
            ]}
          />
        </div>
      </div>
      <Box title={t("Kamar terisi per bulan", "Rooms occupied per month")} action={<span className="text-xs text-stone-600">{t(`dari ${RENTABLE} kamar sewaan`, `of ${RENTABLE} rentable rooms`)}</span>}>
        <ul className="flex gap-2 sm:gap-4">
          {[...MONTHS].reverse().map((x) => (
            <li key={x.m[1]} className="flex flex-1 flex-col items-center gap-1 text-xs tabular-nums">
              <span className="font-semibold">{x.rooms}</span>
              <span aria-hidden="true" className="flex h-16 w-full max-w-12 items-end rounded-md bg-stone-100">
                <span className="w-full rounded-md transition-opacity" style={{ height: `${(x.rooms / RENTABLE) * 100}%`, background: "var(--color-chart-3)", opacity: x === now ? 1 : 0.55 }} />
              </span>
              <span className={x === now ? "font-bold" : "text-stone-600"}>{name(x)}</span>
            </li>
          ))}
        </ul>
      </Box>
      <p className="flex items-start gap-2 px-1 text-sm text-stone-600">
        <Download className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        {t("Setiap rincian bisa diunduh untuk Excel. Deposit yang dipegang dicatat terpisah.", "Every line can be downloaded for Excel. Deposits held are listed apart.")}
      </p>
    </div>
  );
}

const EXTRAS = [["Kamar mandi dalam", "Own bathroom"], ["Lebih besar", "Bigger"], ["Ada jendela / balkon", "Window / balcony"]] as const;

function MyKos({ kos, change }: Props) {
  const t = useT();
  const [pick, setPick] = useState("1-1");
  const [extras, setExtras] = useState<Record<string, string[]>>({ "1-1": ["Kamar mandi dalam"] });
  const code = ROOMS.some((r) => r.code === pick) || kos.added.includes(pick) ? pick : "1-1";
  const chosen = extras[code] ?? [];
  const isNew = kos.added.includes(code);
  const steps = [t("Data kos", "Kos details"), t("Kamar per lantai", "Rooms by floor"), t("Sewa dan deposit", "Rent and deposit"), t("Rekening", "Account")];
  return (
    <div className="space-y-3">
      <Head pic="home" title={t("Kos Saya", "My Kos")} note={t("Susun kos Anda. Ketuk + untuk menambah kamar.", "Lay out your kos. Tap + to add a room.")} />
      <ol className="grid grid-cols-4 gap-1.5">
        {steps.map((label, i) => (
          <li key={label}>
            <span className={"block h-1.5 rounded-full " + (i === 1 ? "bg-gold-500" : "bg-emerald-600")} />
            <span className={"mt-1 block text-xs font-semibold leading-tight " + (i === 1 ? "text-stone-900" : "text-stone-600")}>{i + 1}. {label}</span>
          </li>
        ))}
      </ol>
      <div className="grid items-start gap-3 md:grid-cols-[1.35fr_1fr]">
        <Box
          title="Kos Melati"
          action={
            <span className="flex gap-1.5 text-xs font-semibold">
              <span className="rounded-full bg-cat-pay px-2.5 py-1 text-cat-pay-ink">{t("Putri", "Women")}</span>
              <span className="rounded-full bg-cat-online px-2.5 py-1 text-cat-online-ink">{t("Pasutri", "Couples")}</span>
            </span>
          }
        >
          <Roof className="h-11" />
          <div className="mx-[2%] space-y-1.5 bg-map-facade p-2">
            {[3, 2, 1].map((floor) => {
              const rooms = [...ROOMS.filter((r) => r.floor === floor).map((r) => r.code), ...kos.added.filter((c) => c.startsWith(floor + "-")).sort()];
              return (
                <div key={floor} className="grid grid-cols-5 gap-1.5">
                  {rooms.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={c === code}
                      onClick={() => setPick(c)}
                      className={
                        "flex h-12 flex-col items-center md:h-14 justify-center rounded-lg text-sm font-semibold tabular-nums " +
                        (kos.added.includes(c) ? "bg-gold-100 text-gold-700 " : "bg-white text-stone-900 ") +
                        (c === code ? "ring-2 ring-gold-500" : "ring-1 ring-stone-300 hover:ring-stone-400")
                      }
                    >
                      {c}
                      {(extras[c]?.length ?? 0) > 0 && <span aria-hidden="true" className="mt-0.5 h-1.5 w-1.5 rounded-full bg-gold-500" />}
                    </button>
                  ))}
                  {rooms.length < 5 && (
                    <button
                      type="button"
                      aria-label={t(`Tambah kamar di lantai ${floor}`, `Add a room on floor ${floor}`)}
                      onClick={() => {
                        const c = [4, 5].map((n) => `${floor}-${n}`).find((x) => !rooms.includes(x))!;
                        change({ added: [...kos.added, c] });
                        setPick(c);
                      }}
                      className="flex h-12 md:h-14 items-center justify-center rounded-lg border-2 border-dashed border-gold-400 text-gold-700 hover:bg-gold-50"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div aria-hidden="true" className="h-1.5 rounded-full bg-emerald-700/60" />
          <p className="mt-2 text-sm text-stone-600">{t(`${ROOMS.length + kos.added.length} kamar di 3 lantai`, `${ROOMS.length + kos.added.length} rooms on 3 floors`)}</p>
        </Box>
        <div className="space-y-3">
          <Box
            title={`${t("Kamar", "Room")} ${code}`}
            action={
              isNew ? (
                <button type="button" onClick={() => change({ added: kos.added.filter((c) => c !== code), tenants: Object.fromEntries(Object.entries(kos.tenants).filter(([c]) => c !== code)) })} className="-my-2 min-h-11 text-sm font-semibold text-red-700 hover:underline">
                  {t("Hapus", "Remove")}
                </button>
              ) : undefined
            }
          >
            <p className="flex items-baseline justify-between gap-3 text-sm">
              <span className={chosen.length ? "font-semibold text-gold-700" : "text-stone-600"}>{chosen.length ? t("Harga khusus", "Special price") : t("Ikut harga kos", "Same price as the kos")}</span>
              <span className="font-display text-base font-semibold">{rp(1800000 + chosen.length * 200000)}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {EXTRAS.map(([id, en]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={chosen.includes(id)}
                  onClick={() => setExtras({ ...extras, [code]: toggle(chosen, id) })}
                  className={"key key-small min-h-11 rounded-full px-3.5 text-sm font-semibold " + (chosen.includes(id) ? "key-teal key-down" : "key-plain")}
                >
                  {t(id, en)}
                </button>
              ))}
            </div>
          </Box>
          <Box title={t("Harga kos", "Kos prices")}>
            <ul className="space-y-1.5 text-sm">
              {([[t("Sewa putri", "Women's rent"), 1800000], [t("Sewa pasutri", "Couple rent"), 2200000], ["Deposit", 500000], [t("Tamu per malam", "Guest per night"), 50000]] as [string, number][]).map(([label, n]) => (
                <li key={label} className="flex justify-between gap-3">
                  <span className="text-stone-600">{label}</span>
                  {rp(n)}
                </li>
              ))}
            </ul>
          </Box>
        </div>
      </div>
    </div>
  );
}

const RAIL: { id: Tab; Icon: LucideIcon }[] = [
  { id: "dash", Icon: LayoutDashboard },
  { id: "rooms", Icon: BedDouble },
  { id: "pay", Icon: Wallet },
  { id: "bill", Icon: ReceiptText },
  { id: "fac", Icon: Wrench },
  { id: "report", Icon: ChartColumn },
  { id: "kos", Icon: House },
];

export function DemoScreens() {
  const t = useT();
  const tabs: { id: Tab; label: string; short?: string; pic: string; View: (p: Props) => ReactNode }[] = [
    { id: "dash", label: "Dashboard", pic: "panel", View: Dash },
    { id: "rooms", label: t("Kamar", "Rooms"), pic: "rooms", View: Rooms },
    { id: "pay", label: t("Pembayaran", "Payments"), short: t("Bayar", "Payments"), pic: "wallet", View: Pay },
    { id: "bill", label: t("Biaya gedung", "Building costs"), short: t("Biaya", "Costs"), pic: "receipt", View: Bill },
    { id: "fac", label: t("Fasilitas", "Facilities"), pic: "repairs", View: Facilities },
    { id: "report", label: t("Laporan", "Reports"), pic: "profit", View: Report },
    { id: "kos", label: t("Kos Saya", "My Kos"), pic: "home", View: MyKos },
  ];
  const [tab, setTab] = useState<Tab>("dash");
  const [kos, setKos] = useState(START);
  const [round, setRound] = useState(0); // "Start over" also empties each screen's own memory
  const list = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  // The light of the chosen tab falls on the screen below, right under the tab.
  // Measured after every render, as the labels change width with the language.
  useEffect(() => {
    const el = list.current!;
    const place = () => {
      const a = el.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
      const box = stage.current;
      if (!box) return; // the page is being swapped out
      const b = box.getBoundingClientRect();
      box.style.setProperty("--lamp-x", Math.round(a.left + a.width / 2 - b.left) + "px");
    };
    place();
    const sized = new ResizeObserver(place);
    sized.observe(el);
    return () => sized.disconnect();
  });

  useEffect(() => {
    const open = (e: Event) => {
      setTab((e as CustomEvent<Tab>).detail);
      list.current!.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    window.addEventListener(OPEN_DEMO, open);
    return () => window.removeEventListener(OPEN_DEMO, open);
  }, []);

  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex((x) => x.id === tab);
    const last = tabs.length - 1;
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setTab(tabs[to].id);
    e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[to].focus();
  };

  // A button inside one screen opens another: show that screen from its top.
  const go = (to: Tab) => {
    setTab(to);
    const top = list.current!.getBoundingClientRect().top;
    if (top < 0) list.current!.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    list.current!.querySelector<HTMLElement>(`#demo-tab-${to}`)!.focus({ preventScroll: true });
  };

  return (
    <div>
      <div
        ref={list}
        role="tablist"
        aria-label={t("Tampilan aplikasi", "App views")}
        onKeyDown={arrows}
        className="mx-auto flex max-w-5xl scroll-mt-24 flex-wrap justify-center gap-x-1.5 gap-y-2.5 sm:gap-2"
      >
        {tabs.map((x) => (
          <button
            key={x.id}
            id={`demo-tab-${x.id}`}
            role="tab"
            type="button"
            aria-selected={tab === x.id}
            aria-controls="demo-panel"
            tabIndex={tab === x.id ? 0 : -1}
            onClick={() => setTab(x.id)}
            className="lamp-tab key key-plain flex min-h-[4.75rem] w-[calc(25%-0.3rem)] flex-col items-center justify-center gap-1 rounded-2xl px-1 text-xs font-semibold sm:min-h-12 sm:w-auto sm:flex-row sm:gap-2 sm:whitespace-nowrap sm:rounded-xl sm:px-3 sm:text-sm"
          >
            <Pic name={x.pic} className="h-9 w-9 shrink-0 sm:h-7 sm:w-7" />
            <span className="sm:hidden">{x.short ?? x.label}</span>
            <span className="hidden sm:inline">{x.label}</span>
          </button>
        ))}
      </div>

      <div ref={stage} className="lamp-stage relative isolate mx-auto mt-7 max-w-3xl">
        <div id="demo-panel" role="tabpanel" aria-labelledby={`demo-tab-${tab}`} className="in-app relative flex overflow-hidden rounded-[1.75rem] bg-stone-50 text-stone-900 shadow-2xl ring-1 ring-stone-200">
          <span className="lamp-light" aria-hidden="true" />
          {/* The app's teal menu, narrowed to its icons; the tabs above do the work. */}
          <div aria-hidden="true" className="my-2.5 ml-2.5 hidden w-14 shrink-0 flex-col items-center gap-1.5 rounded-[1.25rem] bg-chrome py-4 ring-1 ring-snow/10 sm:flex">
            <LogoMark className="mb-3 h-8 w-8" />
            {RAIL.map(({ id, Icon }, i) => (
              <span key={i} className={"flex h-10 w-10 items-center justify-center rounded-xl " + (id === tab ? "bg-cream text-brass-deep" : "text-chrome-ink/75")}>
                <Icon className="h-5 w-5" />
              </span>
            ))}
          </div>
          {/* All views share one grid cell; the hidden ones keep their space,
              so the panel is always as tall as the tallest view and never jumps. */}
          <div key={round} className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] p-3.5 sm:p-5">
            {tabs.map(({ id, View }) => (
              <div key={id} className={"[grid-area:1/1] " + (tab === id ? "" : "invisible")}>
                <View kos={kos} change={(patch) => setKos({ ...kos, ...patch })} go={go} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 text-center text-xs text-stone-600">
        {t("Kos contoh dengan data contoh.", "A sample kos with sample data.")}
        <button
          type="button"
          onClick={() => {
            setKos(START);
            setRound(round + 1);
          }}
          className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-emerald-800 hover:underline"
        >
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          {t("Mulai ulang contoh", "Start the sample over")}
        </button>
      </p>
    </div>
  );
}
