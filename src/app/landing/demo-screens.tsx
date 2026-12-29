"use client";

import { VehicleIcon } from "@/components/vehicle-icon";
import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BedDouble, ChartColumn, ChevronDown, Check, CircleCheck, Download, FileText, House, LayoutDashboard, MessageSquareText, Minus, Plus, ReceiptText, Undo2, UserPlus, Wallet, Wrench, type LucideIcon } from "lucide-react";
import { BillHero } from "@/app/(app)/bill/bill-hero";
import { DueMark, TILE_STYLE } from "@/components/building";
import { Door, Roof, Sky, Street } from "@/components/house";
import { useLang, useT } from "@/components/lang-provider";
import { BillIcon, RoomBadge, StatusText, SummaryStrip, WhatsAppIcon, buttonPrimary, buttonQuiet } from "@/components/ledger";
import { LogoMark } from "@/components/logo";
import { PlanTag } from "@/components/plan-tag";
import { Pic } from "@/components/pic";
import { TypeIcon } from "@/components/type-icon";
import { Legend, MAP_ID } from "@/components/room-legend";
import { WaBubble, WaChat } from "@/components/wa-chat";
import { CONDITIONS, CONDITION_TONE, conditionLabel, groupOf, type Condition } from "@/lib/facilities";
import { ROOMS, rp, type DemoRoom } from "./demo";
import { RoomCalendar, type CalRoom } from "@/components/room-calendar";
import { viewOf, type Stay } from "@/lib/room-calendar";
import { DemoEmails } from "./demo-emails";
import { DemoMessages } from "./demo-messages";

// Eight small working screens of the app around one made-up kos. They share one
// memory: a rent marked paid under Payments is also paid on the Dashboard.
// They use the app's own parts where they can, so they keep looking like it.

export const OPEN_DEMO = "kozin:open-demo"; // the notebook above asks for one of these
export type Tab = "dash" | "rooms" | "pay" | "bill" | "fac" | "report" | "msg" | "kos";
type Sample = {
  paid: string[]; // rooms whose January rent came in just now
  bills: string[]; // building bills paid
  conditions: Record<string, Condition>; // things in room 2-3
  added: string[]; // rooms added under Kos Details
  removed: string[]; // sample rooms deleted there
  chat: string; // the tenant whose WhatsApp message is open under Payments
  tenants: Record<string, string>; // people moved in under Rooms
};
const START: Sample = { paid: [], bills: ["penjaga"], conditions: { shower: "perlu_perbaikan" }, added: [], removed: [], chat: "2-1", tenants: {} };
type Props = { kos: Sample; change: (patch: Partial<Sample>) => void; go: (tab: Tab) => void };

const TODAY = 5;
// Whose vehicle is noted: a small picture on the map, like in the app.
const PARKED: Record<string, string> = { "1-1": "Motor", "2-1": "Motor", "2-3": "Mobil", "3-1": "Motor" };
const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
const sum = (list: readonly { amount?: number; rent?: number }[]) => list.reduce((n, x) => n + (x.amount ?? x.rent ?? 0), 0);

// "Rp7,8 jt": fits the narrow Dashboard cards. Sample amounts are in steps of
// Rp50.000, so two decimals never round and the cards add up.
const jt = (n: number) => (n ? `Rp${(n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt` : "Rp0");

const DUE = ROOMS.filter((r) => ["2-1", "3-1", "3-2"].includes(r.code)).sort((a, b) => a.code.localeCompare(b.code));
const SETTLED = ROOMS.filter((r) => r.status === "terisi" && !DUE.includes(r));
const TENANTS = DUE.length + SETTLED.length;
const RENTABLE = ROOMS.filter((r) => r.status !== "keluarga").length;

// Every room as it is now: the sample rooms left, the added ones, and who moved in.
const NEWCOMERS = ["Intan", "Maya", "Tari", "Vina", "Wulan"];
function roomsNow(kos: Sample): DemoRoom[] {
  const added = [...kos.added].sort().map((code): DemoRoom => ({ code, floor: Number(code[0]), status: "kosong" }));
  return [...ROOMS.filter((r) => !kos.removed.includes(r.code)), ...added].map((r) => (kos.tenants[r.code] ? { ...r, status: "terisi", tenant: kos.tenants[r.code], rent: 1800000, due: "5 Feb" } : r));
}

const BILLS = [
  { id: "penjaga", category: "gaji_penjaga", name: ["Gaji penjaga", "Caretaker's pay"], amount: 1500000, day: 1 },
  { id: "listrik", category: "listrik_gedung", name: ["Listrik gedung", "Building power"], amount: 1250000, day: 4 },
  { id: "internet", category: "internet", name: ["Internet", "Internet"], amount: 400000, day: 8 },
  { id: "air", category: "air_pam", name: ["Air PAM", "Water"], amount: 200000, day: 14 },
  { id: "ac", category: "perawatan", name: ["Servis AC", "AC service"], amount: 400000, day: 20 },
] as const;

// Four of the app's own cost types, then three an owner added.
const COST_TYPES = [
  ["Listrik gedung", "Building power", "listrik_gedung"],
  ["Air PAM", "Water", "air_pam"],
  ["Internet", "Internet", "internet"],
  ["Gaji penjaga", "Caretaker's pay", "gaji_penjaga"],
  ["Legalitas & izin", "Permits & legal", null],
  ["Kebersihan & sampah", "Cleaning & rubbish", null],
  ["Keamanan", "Security", null],
] as const;

const THINGS = [
  { id: "shower", photo: "shower", name: ["Shower", "Shower"], note: ["Bocor, menunggu tukang", "Leaking, plumber booked"] },
  { id: "ac", photo: "ac", name: ["AC 3/4 PK", "AC 3/4 HP"], note: ["Servis 14 Jan", "Service 14 Jan"] },
  { id: "kasur", photo: "kasur-rebonit", name: ["Kasur 200 x 120", "Mattress 200 x 120"], note: ["Dicek 2 Jan", "Checked 2 Jan"] },
  { id: "meteran", photo: "meteran-listrik-token", name: ["Meteran token", "Power meter"], note: ["Nomor siap disalin", "Number ready to copy"] },
  { id: "lemari", photo: "lemari", name: ["Lemari + safe", "Wardrobe + safe"], note: ["Dicek 2 Jan", "Checked 2 Jan"] },
  { id: "meja", photo: "meja", name: ["Meja", "Desk"], note: ["Dicek 2 Jan", "Checked 2 Jan"] },
] as const;

// The same things by part of the room, in the app's own order.
const PARTS = [...new Set(THINGS.map((x) => groupOf(x.name[0]).id))]
  .map((id) => { const things = THINGS.filter((x) => groupOf(x.name[0]).id === id); return { part: groupOf(things[0].name[0]), things }; })
  .sort((a, b) => a.part.order - b.part.order);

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

function Dash({ kos, change, go }: Props) {
  const t = useT();
  const lang = useLang();
  const open = DUE.filter((r) => !kos.paid.includes(r.code));
  const late = open.filter((r) => r.late).length;
  const soon = BILLS.filter((b) => !kos.bills.includes(b.id) && b.day <= TODAY + 7);
  const costsLate = soon.filter((b) => b.day < TODAY).length;
  const fixes = Object.values(kos.conditions).filter((c) => c !== "tersedia").length;
  const rooms = roomsNow(kos);
  const people = TENANTS + Object.keys(kos.tenants).length;
  const settled = people - open.length;
  const billsPaid = kos.bills.length;
  // Added up from the same rooms and costs as the other tabs, so the figures
  // move when something is marked paid.
  const income = sum(rooms.filter((r) => r.status === "terisi" && !open.some((o) => o.code === r.code)));
  const costs = sum(BILLS.filter((b) => kos.bills.includes(b.id)));
  const s = (n: number) => (n === 1 ? "" : "s");
  // Late tenants are listed right below, so they get no button here (as in the app).
  const chips = [
    soon.length > 0 && {
      to: "bill",
      tone: costsLate ? "bg-red-100 text-red-800 ring-red-200" : "bg-cat-power text-cat-power-ink ring-gold-200",
      text: t(`${soon.length} biaya operasional${costsLate ? `, ${costsLate} telat` : " perlu dibayar"}`, `${soon.length} operating cost${s(soon.length)} to pay${costsLate ? `, ${costsLate} late` : ""}`),
    },
    fixes > 0 && { to: "fac", tone: "bg-cat-water text-cat-water-ink ring-stone-200", text: t(`${fixes} barang perlu diperbaiki`, `${fixes} item${s(fixes)} to fix`) },
  ].filter(Boolean) as { to: Tab; tone: string; text: string }[];
  const shortcuts: { to: Tab; label: string; Icon: LucideIcon }[] = [
    { to: "pay", label: t("Tagih sewa", "Collect rent"), Icon: Wallet },
    { to: "rooms", label: t("Tambah penghuni", "Add tenant"), Icon: UserPlus },
    { to: "msg", label: t("Kirim pesan WhatsApp", "Send a WhatsApp message"), Icon: MessageSquareText },
    { to: "bill", label: t("Bayar biaya operasional", "Pay bills"), Icon: ReceiptText },
  ];
  return (
    <div className="space-y-3">
      <Head pic="panel" title="Dashboard" note={t("Ringkasan Kos Melati, 5 Januari.", "Overview of Kos Melati, 5 January.")} />
      <div className="relative isolate flex flex-wrap items-center gap-x-4 gap-y-2.5 overflow-hidden rounded-2xl bg-chrome px-4 py-4 text-cream sm:px-5">
        <Image src="/greeting/morning.webp" alt="" fill sizes="(min-width: 768px) 41rem, 90vw" className="pointer-events-none -z-10 object-cover object-right" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-chrome via-chrome/80 to-chrome/10" />
        <p className="font-display text-xl font-bold">{t("Selamat pagi, Ratna", "Good morning, Ratna")}</p>
        {chips.length ? (
          <div className="flex flex-wrap gap-2">
            {chips.map((c) => (
              <button key={c.to} type="button" onClick={() => go(c.to)} className={"inline-flex min-h-11 items-center rounded-full px-3.5 text-sm font-semibold ring-1 hover:brightness-95 " + c.tone}>
                {c.text}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-chrome-ink">
            {late ? t(`${late} tagihan penghuni terlambat, lihat di bawah.`, `${late} tenant bill${late === 1 ? " is" : "s are"} late, see below.`) : t("Semua beres hari ini. Tidak ada yang perlu dikejar.", "All clear today. Nothing to chase.")}
          </p>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-[1.15fr_1fr]">
        <Box title={t("Perlu ditagih minggu ini", "To collect this week")}>
          <ul className="divide-y divide-stone-100">
            {DUE.map((r) => (
              <li key={r.code} className="flex items-center gap-3 py-3">
                <RoomBadge code={r.code} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{r.tenant}</span>
                  <span className="block text-sm text-stone-600">
                    <span className="block tabular-nums">{rp(r.rent!)}</span>
                    {r.late && !kos.paid.includes(r.code) ? (
                      <span className="font-semibold text-red-700">{t(`Telat ${r.late} hari`, `${r.late} days late`)}</span>
                    ) : r.due === "5 Jan" ? (
                      t("Hari ini", "Due today")
                    ) : (
                      t(`Tempo ${r.due}`, `Due ${r.due}`)
                    )}
                  </span>
                </span>
                {kos.paid.includes(r.code) ? (
                  <StatusText label="Lunas" lang={lang} />
                ) : (
                  <button
                    type="button"
                    aria-label={t("Ingatkan", "Remind") + ", " + r.tenant}
                    onClick={() => {
                      change({ chat: r.code });
                      go("pay");
                    }}
                    className={buttonQuiet + " px-3!"}
                  >
                    <WhatsAppIcon />
                    {t("Ingatkan", "Remind")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Box>
        <Box title={t("Kamar terisi", "Rooms occupied")} action={<p className="font-display text-lg font-bold tabular-nums">{people}<span className="text-stone-500">/{rooms.filter((r) => r.status !== "keluarga").length}</span></p>}>
          <TinyHouse kos={kos} />
          <Marks kos={kos} go={go} />
        </Box>
      </div>
      <SummaryStrip
        figures={[
          { label: t("Pemasukan", "Income"), value: jt(income), note: t(`${settled} dari ${people} penghuni lunas`, `${settled} of ${people} tenants paid`) },
          { label: t("Biaya operasional", "Operating costs"), value: jt(costs), note: t(`${billsPaid} dari ${BILLS.length} lunas`, `${billsPaid} of ${BILLS.length} paid`) },
          { lead: true, label: t("Sisa bulan ini", "Left over this month"), value: jt(income - costs), note: t("Pemasukan dikurangi biaya operasional", "Income minus bills"), tone: "good" },
          { label: t("Tunggakan", "Arrears"), value: jt(sum(open.filter((r) => r.late))), note: late ? t(`${late} orang terlambat`, `${late} tenant late`) : t("Tidak ada yang terlambat", "Nothing is late"), tone: late ? "alert" : "plain" },
        ]}
      />
      <ul className="hidden gap-2 sm:grid sm:grid-cols-2 md:grid-cols-4">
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

// The sign on a room whose rent is late ("!") or due within 7 days (a clock).
const markOf = (kos: Sample, r: DemoRoom) => (DUE.some((d) => d.code === r.code) && !kos.paid.includes(r.code) ? { late: Boolean(r.late) } : null);

// What those signs mean, with counts. Tapping one opens Payments.
function Marks({ kos, go }: Pick<Props, "kos" | "go">) {
  const t = useT();
  const marks = ROOMS.map((r) => markOf(kos, r)).filter((m) => m !== null);
  const late = marks.filter((m) => m.late).length;
  const soon = marks.length - late;
  const items = [
    { late: true, n: late, text: t(`${late} telat`, `${late} late`) },
    { late: false, n: soon, text: t(`${soon} jatuh tempo dalam 7 hari`, `${soon} due within 7 days`) },
  ].filter((x) => x.n > 0);
  return (
    <div className="mt-1 flex min-h-11 flex-wrap gap-x-4 text-sm text-stone-600">
      {items.map((x) => (
        <button key={x.text} type="button" onClick={() => go("pay")} className="inline-flex min-h-11 items-center gap-2 underline decoration-stone-300 underline-offset-4 hover:text-stone-900">
          <DueMark late={x.late} />
          {x.text}
        </button>
      ))}
    </div>
  );
}

// The storeys of the room map: floor 3 on top, and a front door or a window
// where a floor has space left. Colours and signs are the app's own.
function Storeys({ rooms, small = false, children }: { rooms: DemoRoom[]; small?: boolean; children: (r: DemoRoom) => ReactNode }) {
  return (
    <div className={"house-wall mx-[2.5%] border-x-2 border-map-facade-edge bg-map-facade " + (small ? "px-1.5 py-2" : "px-2 pb-2 pt-3")}>
      {[3, 2, 1].map((floor) => {
        const row = rooms.filter((r) => r.floor === floor);
        return (
          <div key={floor}>
            {floor < 3 && <span aria-hidden="true" className={"block h-1 rounded-full bg-map-slab " + (small ? "my-2" : "my-3")} />}
            <ul className="grid grid-cols-5 gap-1.5">
              {row.map((r) => (
                <li key={r.code} data-status={r.status} className="relative min-w-0 transition duration-300">
                  {children(r)}
                </li>
              ))}
              {row.length < 5 && (
                <li aria-hidden="true" className={"col-start-5 flex justify-center " + (floor === 1 ? "items-end" : "items-center")}>
                  {floor === 1 ? (
                    <span className={"rounded-t-full border-map-door-frame bg-map-door " + (small ? "h-8 w-5 border-2" : "h-14 w-8 border-[3px] md:h-16 md:w-9")} />
                  ) : (
                    <span className={"grid aspect-square grid-cols-2 gap-0.5 rounded bg-map-facade-edge p-0.5 " + (small ? "w-4" : "w-6")}>
                      {[0, 1, 2, 3].map((n) => (
                        <span key={n} className="rounded-[1px] bg-map-glass" />
                      ))}
                    </span>
                  )}
                </li>
              )}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

// The kos as a small house, like the one on the app's Dashboard.
function TinyHouse({ kos }: { kos: Sample }) {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-72">
      <Roof small />
      <Storeys small rooms={roomsNow(kos)}>
        {(r) => {
          const mark = markOf(kos, r);
          return (
            <span className={"flex h-8 items-center justify-center rounded-md text-[11px] font-semibold " + TILE_STYLE[r.status]}>
              {r.code}
              {mark && <DueMark late={mark.late} className="absolute -right-1 -top-1.5 ring-2 ring-map-facade" />}
            </span>
          );
        }}
      </Storeys>
      <Street small />
    </div>
  );
}

// The same rooms as days in a row. The demo's "today" is 5 January 2027.
const NOW = "2027-01-05";
const MOVED: Record<string, [string, string | null]> = { "3-1": ["2026-10-05", null], "3-2": ["2026-08-08", null], "2-1": ["2026-06-03", null], "2-2": ["2026-11-28", "2027-01-27"], "2-4": ["2026-09-17", null], "1-1": ["2026-07-15", null], "3-4": ["2027-02-01", null] };
function stayed(r: DemoRoom, t: ReturnType<typeof useT>): CalRoom {
  const [from, until] = MOVED[r.code] ?? [NOW, null];
  const one = (kind: Stay["kind"], name: string, a: string, b: string | null): Stay => ({ room: r.code, kind, name, from: a, until: b });
  return {
    code: r.code,
    stays: r.status === "terisi" ? [one("lived", r.tenant!, from, until)]
      : r.status === "dipesan" ? [one("lived", "Tiara", "2026-05-11", "2027-01-03"), one("booked", r.tenant!, from, null)]
      : r.status === "perbaikan" ? [one("closed", t("Perbaikan", "Repair"), "2026-12-29", "2027-01-09")]
      : r.status === "keluarga" ? [one("closed", t("Keluarga", "Family"), "2026-01-01", null)]
      : [one("lived", "Mega", "2026-03-02", "2027-01-02")],
  };
}

function Rooms({ kos, change, go }: Props) {
  const [days, setDays] = useState(false);
  const t = useT();
  const lang = useLang();
  const [pick, setPick] = useState("2-1");
  const rooms = roomsNow(kos);
  const room = rooms.find((r) => r.code === pick) ?? rooms.find((r) => r.code === "2-1")!;
  const fresh = Boolean(kos.tenants[room.code]);
  const count = (s: DemoRoom["status"]) => rooms.filter((r) => r.status === s).length;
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
        <div className="min-w-0">
          <div role="group" aria-label={t("Tampilan kamar", "How to see the rooms")} className="mb-3 grid grid-cols-2 gap-2">
            {([[false, t("Denah", "Map")], [true, t("Kalender", "Calendar")]] as const).map(([v, name]) => (
              <button key={name} type="button" aria-pressed={days === v} onClick={() => setDays(v)} className={"key key-small inline-flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold " + (days === v ? "key-teal key-down" : "key-plain")}>
                {name}{v && <PlanTag plan="pro" />}
              </button>
            ))}
          </div>
          {days ? (
            <>
              <RoomCalendar rooms={[...rooms].sort((a, b) => a.code.localeCompare(b.code)).map((r) => stayed(r, t))} view={viewOf("2027-01", false)} today={NOW} picked={room.code} onPick={setPick}
                words={{ free: t("Kosong", "Empty"), until: (d) => t(`sampai ${d}`, `until ${d}`), from: (d) => t(`dari ${d}`, `from ${d}`), kind: { lived: t("Terisi", "Lived in"), booked: t("Dipesan", "Booked"), day: t("Harian", "By the day"), closed: t("Ditutup", "Closed") }, tick: (x) => x }} />
              <p className="mt-2 text-sm text-stone-600">{t("Januari 2027. Kelihatan kapan tiap kamar kosong. Ketuk satu kamar.", "January 2027. See when each room is empty. Tap a room.")}</p>
            </>
          ) : <>
          <div id={MAP_ID} className="house-map">
            <Sky>
              <div className="mx-auto w-[96%] pt-7">
                <Roof />
                <Storeys rooms={rooms}>
                  {(r) => {
                    const mark = markOf(kos, r);
                    return (
                      <button
                        type="button"
                        aria-pressed={r.code === room.code}
                        aria-label={`${t("Kamar", "Room")} ${r.code}, ${label[r.status]}${r.tenant ? ", " + r.tenant : ""}${mark ? ", " + (mark.late ? t("terlambat", "late") : t("jatuh tempo dalam 7 hari", "due within 7 days")) : ""}`}
                        onClick={() => setPick(r.code)}
                        className={"flex h-14 w-full flex-col items-center justify-center rounded-lg px-px transition-transform hover:-translate-y-0.5 md:h-16 " + TILE_STYLE[r.status] + (r.code === room.code ? " outline-3 outline-offset-1 outline-gold-500" : "")}
                      >
                        <span className="font-display text-sm font-bold tabular-nums md:text-base">{r.code}</span>
                        <span className="hidden w-full truncate text-center text-[11px] tracking-tight md:block">{r.tenant?.split(" ")[0] ?? label[r.status]}</span>
                        {mark && <DueMark late={mark.late} className="absolute -right-1 -top-1.5 ring-2 ring-map-facade" />}
                        {r.status === "terisi" && PARKED[r.code] && <VehicleIcon kind={PARKED[r.code]} className="absolute bottom-0.5 right-1 h-3.5 w-3.5" />}
                      </button>
                    );
                  }}
                </Storeys>
              </div>
              <Street />
            </Sky>
          </div>
          <Marks kos={kos} go={go} />
          <Legend counts={{ terisi: count("terisi"), kosong: count("kosong"), dipesan: count("dipesan"), perbaikan: count("perbaikan"), keluarga: count("keluarga") }} couples={0} lang={lang} />
          </>}
        </div>
        <div className="min-w-0 space-y-3">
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
      <div className="slab rounded-2xl bg-white p-4">
        <p className="font-display font-bold">{t("Tanggal tagihan", "Billing days")}</p>
        <ul className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-1 md:gap-1.5">
          {calendar.map((r) => (
            <li key={r.code}>
              <button type="button" onClick={() => setPick(r.code)} className={"flex min-h-12 w-full md:min-h-10 items-center gap-2 rounded-xl px-1.5 py-1.5 text-left ring-1 md:gap-2.5 md:px-2 md:py-1 " + (r.code === room.code ? "bg-gold-50 ring-gold-500" : "bg-stone-50 ring-stone-200 hover:bg-stone-100")}>
                <span className="inline-flex h-9 w-8 shrink-0 md:h-8 items-center justify-center rounded-lg bg-emerald-100 font-display font-bold tabular-nums text-emerald-800">{parseInt(r.due!)}</span>
                <span className="min-w-0 flex-1 text-sm leading-tight md:flex md:justify-between md:gap-2">
                  <span className="block font-semibold">{r.tenant}</span>
                  <span className="block text-xs text-stone-600">{r.code}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
        </div>
      </div>
    </div>
  );
}

function Pay({ kos, change }: Props) {
  const t = useT();
  const lang = useLang();
  const chat = kos.chat;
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
      <Head pic="wallet" title={t("Tagihan", "Bills")} note={t("Tandai lunas, kirim pengingat WhatsApp.", "Mark rent paid, send WhatsApp reminders.")} />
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
                      change({ paid: toggle(kos.paid, r.code), chat: r.code });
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
                        change({ chat: r.code });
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
                    {/* The signed PDF, as it looks once it's in the chat. */}
                    <span className="mb-1.5 flex items-center gap-2.5 rounded-lg bg-white px-2.5 py-2 text-stone-900 ring-1 ring-stone-200">
                      <FileText className="h-6 w-6 shrink-0 text-red-700" aria-hidden="true" />
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate font-semibold">{t("Kwitansi", "Receipt")} {chat}.pdf</span>
                        <span className="block text-xs text-stone-600">{t("Dengan logo dan tanda tangan Anda", "With your logo and signature")}</span>
                      </span>
                    </span>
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
      <Head pic="receipt" title={t("Biaya operasional", "Operating costs")} note={t("Listrik, internet, air, dan gaji penjaga.", "Power, internet, water and the caretaker's pay.")} />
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
        t={t}
        money={rp}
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
      <div className="slab rounded-2xl bg-white p-4">
        <p className="font-display font-bold">{t("Jenis biaya", "Cost types")}</p>
        <p className="text-sm text-stone-600">{t("Untuk mengelompokkan biaya di Laporan. Jenisnya bisa Anda tambah sendiri.", "They group your costs in Reports. You can add your own.")}</p>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {COST_TYPES.map(([id, en, builtin]) => (
            <li key={id} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-stone-50 py-1 pl-1.5 pr-3 text-sm font-medium ring-1 ring-stone-200">
              <TypeIcon label={id} builtin={builtin} />
              {t(id, en)}
            </li>
          ))}
        </ul>
      </div>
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
      <div className="grid grid-flow-dense grid-cols-2 gap-3 md:grid-cols-3">
        {PARTS.map(({ part, things }) => (
          <section key={part.id} className={things.length > 1 ? "col-span-2" : ""}>
            <h3 className="mb-1.5 truncate text-sm font-semibold text-stone-600">{t(part.id, part.en)}</h3>
            <ul className={"grid gap-3 " + (things.length > 1 ? "grid-cols-2" : "")}>
              {things.map((x) => {
                const now = at(x.id);
                const name = t(x.name[0], x.name[1]);
                const next = CONDITIONS[(CONDITIONS.indexOf(now) + 1) % CONDITIONS.length];
                return (
                  <li key={x.id} className="slab flex flex-col overflow-hidden rounded-2xl bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element -- small static product shots */}
                    <img src={`/facilities/${x.photo}.webp`} alt="" loading="lazy" className="facility-photo aspect-[8/5] w-full bg-[#ecebe7] object-cover" />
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
          </section>
        ))}
      </div>
    </div>
  );
}

function Messages({ kos }: Props) {
  const t = useT();
  const lang = useLang();
  const late = DUE.filter((r) => r.late && !kos.paid.includes(r.code));
  const paid = DUE.filter((r) => kos.paid.includes(r.code));
  const costs = BILLS.filter((b) => b.day < TODAY && !kos.bills.includes(b.id));
  const broken = THINGS.filter((x) => (kos.conditions[x.id] ?? "tersedia") !== "tersedia");
  const today = broken.filter((x) => kos.conditions[x.id] !== START.conditions[x.id]);
  const room = t("Kamar", "Room");
  const fault = (x: (typeof THINGS)[number]) => `${room} 2-3 · ${t(x.name[0], x.name[1])}: ${conditionLabel(kos.conditions[x.id], lang)}`;
  return (
    <div className="space-y-3">
      <Head pic="mail" title={t("Pesan & email", "Messages & email")} note={t("Pilih pesan. Nama, harga, dan kamar kosong terisi sendiri.", "Pick a message. Names, prices and empty rooms fill themselves in.")} />
      <DemoMessages rooms={roomsNow(kos)} />
      <DemoEmails
        morning={[
          ...late.map((r) => ({ text: t(`${room} ${r.code} · ${r.tenant} telat ${r.late} hari, ${rp(r.rent!)}`, `${room} ${r.code} · ${r.tenant} is ${r.late} days late, ${rp(r.rent!)}`) })),
          ...costs.map((b) => ({ text: t(`${b.name[0]} telat ${TODAY - b.day} hari, ${rp(b.amount)}`, `${b.name[1]} is ${TODAY - b.day} day${TODAY - b.day === 1 ? "" : "s"} late, ${rp(b.amount)}`) })),
          // As in the app: something that was already broken doesn't send an email on its own.
          ...(late.length + costs.length + today.length ? broken : []).map((x) => ({ kind: "repairs", text: fault(x) })),
        ]}
        evening={[
          ...paid.map((r) => ({ text: t(`${room} ${r.code} · ${r.tenant} membayar ${rp(r.rent!)}`, `${room} ${r.code} · ${r.tenant} paid ${rp(r.rent!)}`) })),
          ...today.map((x) => ({ text: fault(x) })),
        ]}
      />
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
        {t("Laporannya bisa diunduh sebagai Excel atau PDF. Deposit yang dipegang dicatat terpisah.", "Download the report as Excel or PDF. Deposits held are listed apart.")}
      </p>
    </div>
  );
}

const EXTRAS = [["Kamar mandi dalam", "Own bathroom"], ["Lebih besar", "Bigger"], ["Ada jendela / balkon", "Window / balcony"]] as const;

function MyKos({ kos, change }: Props) {
  const t = useT();
  const [pick, setPick] = useState("1-1");
  const [confirm, setConfirm] = useState<string | null>(null); // the room about to be deleted
  const [extras, setExtras] = useState<Record<string, string[]>>({ "1-1": ["Kamar mandi dalam"] });
  const rooms = roomsNow(kos);
  const room = rooms.find((r) => r.code === pick) ?? rooms.find((r) => r.code === "1-1")!;
  const code = room.code;
  const chosen = extras[code] ?? [];
  const steps = [t("Data kos", "Kos details"), t("Kamar per lantai", "Rooms by floor"), t("Sewa dan deposit", "Rent and deposit"), t("Rekening", "Account")];
  // Only an empty room can go, as in the app. One that was just added goes at
  // once; any other asks first.
  const drop = (c: string) => {
    setConfirm(null);
    change(kos.added.includes(c) ? { added: kos.added.filter((x) => x !== c) } : { removed: [...kos.removed, c] });
  };
  const ask = (c: string) => {
    if (kos.added.includes(c)) return drop(c);
    setPick(c);
    setConfirm(c);
  };
  const add = (floor: number) => {
    const c = [1, 2, 3, 4, 5].map((n) => `${floor}-${n}`).find((x) => !rooms.some((r) => r.code === x))!;
    change(kos.removed.includes(c) ? { removed: kos.removed.filter((x) => x !== c) } : { added: [...kos.added, c] });
    setPick(c);
    setConfirm(null);
  };
  const round = "inline-flex h-11 w-11 items-center justify-center rounded-full text-emerald-800 hover:bg-emerald-50 active:scale-90 disabled:text-stone-300 disabled:hover:bg-transparent";
  return (
    <div className="space-y-3">
      <Head pic="home" title={t("Data Kos", "Kos Details")} note={t("Atur jumlah kamar dengan − dan +. Ketuk pintu untuk membukanya.", "Set the number of rooms with − and +. Tap a door to open it.")} />
      <ol className="grid grid-cols-4 gap-1.5">
        {steps.map((label, i) => (
          <li key={label}>
            <span className={"block h-1.5 rounded-full " + (i === 1 ? "bg-gold-500" : "bg-emerald-600")} />
            <span className={"mt-1 block text-xs font-semibold leading-tight " + (i === 1 ? "text-stone-900" : "text-stone-600")}>{i + 1}. {label}</span>
          </li>
        ))}
      </ol>
      <div className="grid items-start gap-3 md:grid-cols-[1.35fr_1fr]">
        <Sky>
          <div className="mx-auto w-[96%] pt-5">
            <Roof sign="Kos Melati" note={t(`3 lantai, ${rooms.length} kamar`, `3 floors, ${rooms.length} rooms`)} />
            <div className="house-wall mx-[2.5%] border-x-2 border-map-facade-edge bg-map-facade">
              {[3, 2, 1].map((floor) => {
                const row = rooms.filter((r) => r.floor === floor);
                const free = row.findLast((r) => r.status === "kosong");
                return (
                  <section key={floor} aria-label={t(`Lantai ${floor}`, `Floor ${floor}`)} className="px-2 pt-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display font-bold">{t(`Lantai ${floor}`, `Floor ${floor}`)}</p>
                      <div role="group" aria-label={t(`Jumlah kamar di lantai ${floor}`, `Number of rooms on floor ${floor}`)} className="flex items-center rounded-full bg-white ring-1 ring-stone-200">
                        <button type="button" disabled={!free} onClick={() => free && ask(free.code)} aria-label={t(`Kurangi satu kamar di lantai ${floor}`, `Take away a room on floor ${floor}`)} title={free ? undefined : t("Tidak ada kamar kosong di lantai ini.", "No empty room on this floor.")} className={round}>
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <span aria-live="polite" className="min-w-6 text-center font-display text-lg font-bold tabular-nums">{row.length}</span>
                        <button type="button" disabled={row.length >= 5} onClick={() => add(floor)} aria-label={t(`Tambah kamar di lantai ${floor}`, `Add a room on floor ${floor}`)} className={round}>
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <ul className={"grid [--row:6.25rem]! [&_.house-door]:h-25! [&_.house-doorway]:h-15! [&_.house-window]:hidden " + (floor > 1 ? "house-rail" : "")} style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
                      {row.map((r) => (
                        <Door
                          key={r.code}
                          code={r.code}
                          tone={kos.added.includes(r.code) ? "new" : "saved"}
                          bad={false}
                          open={r.code === code}
                          label={t(`Buka kamar ${r.code}`, `Open room ${r.code}`)}
                          onClick={() => {
                            setPick(r.code);
                            setConfirm(null);
                          }}
                        />
                      ))}
                    </ul>
                    {free && confirm === free.code && (
                      <div role="group" aria-label={t(`Hapus kamar ${confirm}`, `Delete room ${confirm}`)} className="my-3 space-y-2.5 rounded-2xl bg-white p-3 text-center shadow-lg ring-2 ring-red-300">
                        <p className="text-sm font-semibold">{t(`Hapus kamar ${confirm}?`, `Delete room ${confirm}?`)}</p>
                        <div className="flex justify-center gap-2">
                          <button type="button" onClick={() => setConfirm(null)} className={buttonQuiet}>{t("Batal", "Keep it")}</button>
                          <button type="button" onClick={() => drop(confirm)} className="min-h-11 rounded-xl bg-red-50 px-4 text-sm font-semibold text-red-800 ring-1 ring-red-300 hover:bg-red-100">{t("Hapus", "Delete")}</button>
                        </div>
                      </div>
                    )}
                    <span aria-hidden="true" className={"-mx-2 block bg-map-slab " + (floor === 1 ? "h-1" : "h-2")} />
                  </section>
                );
              })}
            </div>
          </div>
          <Street />
        </Sky>
        <div className="space-y-3">
          <Box
            title={`${t("Kamar", "Room")} ${code}`}
            action={
              room.status === "kosong" ? (
                <button type="button" onClick={() => ask(code)} className="-my-2 min-h-11 text-sm font-semibold text-red-700 hover:underline">
                  {t("Hapus", "Delete")}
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
  { id: "msg", Icon: MessageSquareText },
  { id: "kos", Icon: House },
];

// One screen by itself, for a Free owner who opens a Pro page in the app.
export function DemoPreview({ id }: { id: "bill" | "fac" | "report" }) {
  const [kos, setKos] = useState(START);
  const View = { bill: Bill, fac: Facilities, report: Report }[id];
  return <View kos={kos} change={(patch) => setKos({ ...kos, ...patch })} go={() => {}} />;
}

export function DemoScreens() {
  const t = useT();
  const tabs: { id: Tab; label: string; short?: string; pic: string; View: (p: Props) => ReactNode }[] = [
    { id: "dash", label: "Dashboard", pic: "panel", View: Dash },
    { id: "rooms", label: t("Kamar", "Rooms"), pic: "rooms", View: Rooms },
    { id: "pay", label: t("Tagihan", "Bills"), pic: "wallet", View: Pay },
    { id: "bill", label: t("Biaya operasional", "Operating costs"), short: t("Biaya", "Costs"), pic: "receipt", View: Bill },
    { id: "fac", label: t("Fasilitas", "Facilities"), pic: "repairs", View: Facilities },
    { id: "report", label: t("Laporan", "Reports"), pic: "profit", View: Report },
    { id: "msg", label: t("Pesan & email", "Messages & email"), short: t("Pesan", "Messages"), pic: "mail", View: Messages },
    { id: "kos", label: t("Data Kos", "Kos Details"), pic: "home", View: MyKos },
  ];
  const [tab, setTab] = useState<Tab>("dash");
  const [kos, setKos] = useState(START);
  const [did, setDid] = useState({ n: 0, text: "" }); // what the last tap changed
  const [tap, setTap] = useState({ n: 0, x: 0, y: 0 }); // where the screen was tapped
  const [round, setRound] = useState(0); // "Start over" also empties each screen's own memory
  const [full, setFull] = useState(false); // the screen is cut short until someone wants more, so the page stays short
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

  // A note in the notebook above opens its own screen here.
  useEffect(() => {
    const open = (e: Event) => {
      setTab((e as CustomEvent<Tab>).detail);
      list.current!.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    window.addEventListener(OPEN_DEMO, open);
    return () => window.removeEventListener(OPEN_DEMO, open);
  }, []);

  // Every change in the sample answers: a note says what happened.
  const change = (patch: Partial<Sample>) => {
    setKos({ ...kos, ...patch });
    setFull(true);
    const text =
      patch.paid ? (patch.paid.length > kos.paid.length ? t("Lunas. Pemasukan bertambah.", "Paid. Income went up.") : t("Kembali jadi belum lunas.", "Back to unpaid."))
      : patch.bills ? (patch.bills.length > kos.bills.length ? t("Biaya dibayar. Untung dihitung ulang.", "Cost paid. Profit worked out again.") : t("Kembali jadi belum dibayar.", "Back to unpaid."))
      : patch.conditions ? t("Kondisi barang diperbarui.", "Item condition updated.")
      : patch.tenants ? t("Denah kamar ikut berubah.", "The room map changed too.")
      : patch.chat ? t("Pesan WhatsApp sudah ditulis.", "The WhatsApp message is written.")
      : "";
    if (text) setDid({ n: did.n + 1, text });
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

  // A button inside one screen opens another: show that screen from its top.
  const go = (to: Tab) => {
    setTab(to);
    setFull(true);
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
        className="mx-auto grid max-w-3xl scroll-mt-24! grid-cols-4 gap-x-1.5 gap-y-2.5 sm:gap-2 xl:flex xl:max-w-none xl:justify-center"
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
            className="lamp-tab key key-plain flex min-h-[4.75rem] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-xs font-semibold sm:min-h-12 sm:flex-row sm:gap-2 sm:whitespace-nowrap sm:rounded-xl sm:px-3 sm:text-sm"
          >
            <Pic name={x.pic} className="h-9 w-9 shrink-0 sm:h-7 sm:w-7" />
            <span className="xl:hidden">{x.short ?? x.label}</span>
            <span className="hidden xl:inline">{x.label}</span>
          </button>
        ))}
      </div>

      <div ref={stage} className="lamp-stage relative isolate mx-auto mt-7 max-w-3xl">
        {did.n > 0 && (
          <p key={did.n} role="status" className="demo-note pointer-events-none fixed bottom-6 left-1/2 z-40 flex w-max max-w-[92%] items-center gap-2 rounded-full bg-brand px-4 py-2.5 text-sm font-semibold text-cream shadow-xl">
            <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-gold-400" />{did.text}
          </p>
        )}
        <div id="demo-panel" role="tabpanel" aria-labelledby={`demo-tab-${tab}`}
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            if ((e.target as Element).closest("button:not([data-more])")) setTap({ n: tap.n + 1, x: e.clientX - r.left, y: e.clientY - r.top });
          }}
          // Tabbing into the part that is cut off opens it.
          onFocus={(e) => e.target.matches(":focus-visible:not([data-more])") && setFull(true)}
          className={"in-app relative flex overflow-hidden rounded-[1.75rem] bg-stone-50 text-stone-900 shadow-2xl ring-1 ring-stone-200" + (full ? "" : " max-h-[31rem] sm:max-h-[42rem]")}>
          <span className="lamp-light" aria-hidden="true" />
          {tap.n > 0 && <span key={"tap" + tap.n} aria-hidden="true" className="tap-light" style={{ left: tap.x, top: tap.y }} />}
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
              <div key={id} className={"[grid-area:1/1] " + (tab === id ? "demo-in" : "invisible")}>
                <View kos={kos} change={change} go={go} />
              </div>
            ))}
          </div>
          {!full && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center bg-linear-to-t from-stone-50 from-40% to-transparent pb-4 pt-20">
              <button type="button" data-more="" onClick={() => setFull(true)} className="key key-teal key-small pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold">
                {t("Lihat selengkapnya", "Show the rest")}
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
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
