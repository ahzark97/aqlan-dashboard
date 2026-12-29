"use client";

import { PlanTag } from "@/components/plan-tag";
import { useState, type ReactNode } from "react";
import { MoreOnPhones } from "./more-on-phones";
import { Lock, Zap } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";
import { Num } from "./num";

// The features as rules in plain sentences. The gold words are the owner's
// settings: tap one and the result below follows, worked out the way the app
// does it. Only rules the app really has today; the numbers are made up.
const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");
const RENT = 1_800_000;
const INCOME = 21_600_000; // 12 rooms

export function Rules() {
  const t = useT();
  return (
    <MoreOnPhones className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5" wide short="max-md:[&>li:nth-child(n+3)]:hidden md:max-lg:[&>li:nth-child(n+5)]:hidden lg:[&>li:nth-child(n+4)]:hidden" label={t("Lihat aturan lainnya", "See the other rules")}>
      {/* phones show the first two: a bill and the profit, not two about bills */}
      <DueDay t={t} />
      <Profit t={t} />
      <Staff t={t} />
      <Message t={t} />
      <LateFee t={t} />
      <Prepay t={t} />
    </MoreOnPhones>
  );
}

type T = ReturnType<typeof useT>;

// A word you can change: each tap takes the next choice.
function Pick({ options, at, onPick }: { options: string[]; at: number; onPick: (next: number) => void }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => onPick((at + 1) % options.length)}
      aria-label={t(`${options[at]}, ketuk untuk mengganti`, `${options[at]}, tap to change`)}
      className="key key-pick key-small mx-0.5 my-0.5 inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 align-middle text-lg font-bold leading-none"
    >
      {options[at]}
      <span aria-hidden="true" className="flex flex-col gap-0.5">
        {options.map((o, i) => <span key={o} className={"h-1 w-1 rounded-full bg-current " + (i === at ? "" : "opacity-35")} />)}
      </span>
    </button>
  );
}

// pro: not in Free (see plan-table.tsx). label: what is automatic about it.
function Rule({ pic, title, children, result, pro, label }: { pic: string; title: string; children: ReactNode; result: ReactNode; pro?: boolean; label?: string }) {
  const t = useT();
  // title, sentence and result line up across the cards beside it
  return (
    <li className="slab rise row-span-3 grid grid-rows-subgrid gap-y-0 rounded-2xl bg-white p-5 sm:p-6">
      <h3 className="flex items-center gap-2.5 text-base text-stone-600"><Pic name={pic} className="h-9 w-9 shrink-0" />{title}
        {pro && <PlanTag plan="pro" size="md" className="ml-auto" />}
      </h3>
      <p className="mt-2 font-display text-xl font-bold leading-[1.8] text-stone-900">{children}</p>
      <div className="flex pt-4">
        <div aria-live="polite" className="flex min-h-36 w-full flex-col rounded-2xl bg-emerald-50 p-4">
          <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-800"><Zap aria-hidden="true" className="h-4 w-4 fill-current" />{label ?? t("Otomatis", "Automatic")}</p>
          <div className="flex flex-1 flex-col justify-center pt-2">{result}</div>
        </div>
      </div>
    </li>
  );
}

const Big = ({ children, note }: { children: ReactNode; note: ReactNode }) => (
  <>
    <p className="font-display text-3xl font-bold tabular-nums text-stone-900">{children}</p>
    <p className="mt-1 text-sm leading-snug text-stone-600">{note}</p>
  </>
);

function DueDay({ t }: { t: T }) {
  const days = [5, 17, 28];
  const [at, set] = useState(1);
  return (
    <Rule
      pic="calendar"
      title={t("Tagihan sewa", "Rent bills")}
      result={
        <>
          <div aria-hidden="true" className="relative mx-3 h-16">
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between">
              {Array.from({ length: 31 }, (_, i) => <span key={i} className={"w-0.5 rounded-full " + (i % 7 === 0 ? "h-4 bg-stone-400" : "h-2.5 bg-stone-300")} />)}
            </div>
            <span className="absolute bottom-1 flex -translate-x-1/2 flex-col items-center transition-[left] duration-500 motion-reduce:transition-none" style={{ left: `${((days[at] - 1) / 30) * 100}%` }}>
              <span className="flex h-9 w-10 items-center justify-center rounded-lg bg-brand font-display text-lg font-bold text-cream">{days[at]}</span>
              <span className="h-6 w-0.5 bg-gold-500" />
            </span>
          </div>
          <p className="mt-2 text-sm leading-snug text-stone-600">{t(`Tagihan Ayu jatuh tempo tiap tanggal ${days[at]}, dibuat setiap bulan.`, `Ayu's bill is made every month, due on day ${days[at]}.`)}</p>
        </>
      }
    >
      {t("Ayu masuk tanggal", "Ayu moved in on day")} <Pick options={days.map(String)} at={at} onPick={set} />
    </Rule>
  );
}

function LateFee({ t }: { t: T }) {
  const grace = [3, 5, 7], fee = [10_000, 20_000, 50_000], late = 8;
  const [g, setG] = useState(0);
  const [f, setF] = useState(0);
  return (
    <Rule pro pic="bills" title={t("Denda telat", "Late fees")} result={<Big note={t(`Telat ${late} hari, dendanya sudah terhitung. Anda yang memutuskan ditagih atau tidak.`, `${late} days late, and the fee is worked out. You decide whether to charge it.`)}><Num value={(late - grace[g]) * fee[f]} /></Big>}>
      {t("Telat lebih dari", "More than")} <Pick options={grace.map((n) => t(`${n} hari`, `${n} days`))} at={g} onPick={setG} /> {t("kena", "late costs")} <Pick options={fee.map(rp)} at={f} onPick={setF} /> {t("per hari", "a day")}
    </Rule>
  );
}

function Message({ t }: { t: T }) {
  const [at, set] = useState(0);
  const fill = (s: string) => <b className="font-semibold text-emerald-800 dark:text-inherit">{s}</b>;
  const who = fill("Rina"), room = fill("3-1"), sum = fill(rp(RENT));
  const words = [
    t("santai", "friendly"),
    t("sopan", "formal"),
    t("singkat", "short"),
  ];
  const text = [
    <>{t("Hai Kak ", "Hi ")}{who}{t("! Sewa kamar ", "! Rent for room ")}{room} {sum}{t(" sudah waktunya ya 😊", " is due 😊")}</>,
    <>{t("Selamat pagi, ", "Good morning, ")}{who}{t(". Kami ingatkan sewa kamar ", ". A reminder that rent for room ")}{room}{t(" sebesar ", " of ")}{sum}{t(". Terima kasih.", " is due. Thank you.")}</>,
    <>{who}, {t("kamar ", "room ")}{room}: {sum}. {t("Makasih!", "Thanks!")}</>,
  ];
  return (
    <Rule
      label={t("Disiapkan otomatis, Anda kirim", "Prepared automatically, you send it")}
      pic="mail"
      title={t("Pesan WhatsApp", "WhatsApp messages")}
      result={
        <>
          <p className="wa-bubble wa-out min-h-[4.75rem]">{text[at]}</p>
          <p className="mt-2 text-sm leading-snug text-stone-600">{t("Nama, kamar, dan jumlah sudah terisi.", "Name, room and amount are already filled in.")}</p>
        </>
      }
    >
      {t("Tulis pengingat yang", "Write a reminder that's")} <Pick options={words} at={at} onPick={set} />
    </Rule>
  );
}

function Profit({ t }: { t: T }) {
  const costs: [string, number][] = [[t("internet", "internet"), 450_000], [t("gaji penjaga", "caretaker pay"), 2_000_000], [t("servis AC", "AC service"), 300_000]];
  const [at, set] = useState(1);
  return (
    <Rule pro pic="profit" title={t("Untung bersih", "Net profit")} result={<Big note={t(`Sewa masuk ${rp(INCOME)}, dikurangi biaya itu.`, `${rp(INCOME)} rent received, minus that cost.`)}><Num value={INCOME - costs[at][1]} /></Big>}>
      {t("Bulan ini saya bayar", "This month I paid")} <Pick options={costs.map(([name]) => name)} at={at} onPick={set} /> {rp(costs[at][1])}
    </Rule>
  );
}

function Prepay({ t }: { t: T }) {
  const months = [3, 6, 12], off = [5, 10];
  const [m, setM] = useState(1);
  const [o, setO] = useState(0);
  const full = RENT * months[m];
  return (
    <Rule pic="discount" title={t("Bayar di muka", "Paying ahead")} result={<Big note={<><s>{rp(full)}</s> {t(`hemat ${rp((full * off[o]) / 100)}`, `saves ${rp((full * off[o]) / 100)}`)}</>}><Num value={(full * (100 - off[o])) / 100} /></Big>}>
      {t("Bayar", "Pay")} <Pick options={months.map((n) => t(`${n} bulan`, `${n} months`))} at={m} onPick={setM} /> {t("sekaligus, potong", "at once, get")} <Pick options={off.map((n) => `${n}%`)} at={o} onPick={setO} />{t("", " off")}
    </Rule>
  );
}

// The three roles of the app (docs/ROLES-SPEC.md), on one made-up room.
function Staff({ t }: { t: T }) {
  const [at, set] = useState(0);
  const row = "flex items-center justify-between gap-3 border-b border-emerald-200 py-1.5 last:border-0";
  const closed = <span className="inline-flex items-center gap-1 font-normal text-stone-600"><Lock aria-hidden="true" className="h-3.5 w-3.5" />{t("tertutup", "closed")}</span>;
  const rows: [string, ReactNode][] = [
    [t("Shower 3-2 bocor", "Shower 3-2 leaking"), t("perlu dicek", "to check")],
    [t("Penghuni 3-2", "Tenant of 3-2"), at > 0 ? "Laras" : closed],
    [t("Catat pembayaran", "Record a payment"), at > 1 ? t("bisa", "yes") : closed],
    [t("Harga dan rekening", "Prices and bank account"), closed],
  ];
  return (
    <Rule
      pro
      pic="safe"
      title={t("Peran staf", "Staff roles")}
      label={t("Yang bisa dibuka", "What they can open")}
      result={
        <dl className="text-sm text-stone-800">
          {rows.map(([name, value]) => <div key={name} className={row}><dt>{name}</dt><dd className="font-semibold">{value}</dd></div>)}
        </dl>
      }
    >
      {t("Staf ini seorang", "This person is the")} <Pick options={["cleaner", "caretaker", "admin"]} at={at} onPick={set} />
    </Rule>
  );
}
