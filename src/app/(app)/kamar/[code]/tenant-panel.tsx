import { AHEAD_MAX, nextPeriod, perTerm, termText } from "@/lib/rent-term";
import { isHouse, termOf } from "@/lib/house";
import { EmptyDoor } from "./empty-door";
import { DayRent, type DayStay } from "./day-rent";
import { dayGuests, loadDayRent, type DayMoney } from "@/lib/day-rent";
import { planHas } from "@/lib/plan";
import { loadDocRules } from "@/lib/doc-rules";
import { BlurredAmount } from "@/components/money-blur";
import { getT, pageT } from "@/lib/i18n";
import { word, type Lang } from "@/lib/i18n-shared";
import { cache } from "react";
import Link from "next/link";
import { GuestStays } from "./guest-stay";
import { TenantServices } from "./tenant-services";
import { DueDateForm } from "./due-date-form";
import { getCurrentUser, sources } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, rupiah } from "@/lib/format";
import { formatWhatsapp } from "@/lib/phone";
import { loadVehicles, type Vehicle } from "@/lib/vehicles";
import { loadDayRates, loadStays, relativeIn } from "@/lib/relative-stays";
import { NextTenant } from "./next-tenant";
import { ContractCard } from "./contract-card";
import { bookableFrom, listRooms, type RoomRow } from "@/lib/rooms";
import { Handover } from "./handover";
import { LastStayPhotos, RoomPhotos } from "../room-photos";
import { DepositFix, EndEarly, TenancyActions } from "./tenancy-panel-actions";
import { RoomTabs, type RoomTab } from "./room-tabs";
import { DocumentManager } from "./document-manager";
import { RentDiscounts } from "./rent-discounts";
import { PrepayForm } from "./prepay-form";
import {
  INVOICE_COLUMNS,
  STATUS_CHIP,
  invoiceTitle,
  nextDueOf,
  receiptText,
  reminderText,
  toInvoice,
  todayJakarta,
  waLink,
  type InvoiceRow,
} from "@/lib/invoices";
import { listPayouts, payoutLine } from "@/lib/payout";
import { bodyOf, loadTemplates } from "@/lib/templates";
import { SendFile } from "@/components/send-file";
import { buttonQuiet } from "@/components/ledger";

type Tenancy = {
  id: string;
  status: "active" | "booked";
  occupant_type: "single" | "married_couple";
  tenant_gender: "female" | "male" | null;
  husband_name: string | null;
  start_date: string;
  billing_start: string | null;
  monthly_rate: number;
  intro_rate: number | null;
  intro_months: number;
  deposit_amount: number;
  tenant: {
    id: string;
    full_name: string;
    whatsapp: string;
    occupation: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
  };
};

// Who lives in or has booked a room. The page asks for this together with the
// room itself (page.tsx), so it goes by the code; asked twice, it is one trip.
export const tenanciesIn = cache(async (code: string) =>
  (await createClient())
    .from((await sources()).stays)
    .select(
      "id, status, occupant_type, tenant_gender, husband_name, start_date, billing_start, monthly_rate, intro_rate, intro_months, deposit_amount, tenant:tenants(id, full_name, whatsapp, occupation, emergency_contact_name, emergency_contact_phone), room:rooms!inner(code)",
    )
    .eq("room.code", code)
    .in("status", ["active", "booked"])
    .order("start_date"),
);

// With a tenant, the page is three parts: the tenant, their bills, the room.
// Without one there is little to show, so everything stays on one page.
export async function TenantPanel({ room, roomPart, tab }: { room: RoomRow; roomPart: React.ReactNode; tab: RoomTab }) {
  const { t: tr, lang } = await getT();
  const title = tr("Penghuni", "Tenant");
  if (room.status === "keluarga" || room.status === "perbaikan") {
    return (
      <div className="space-y-6">
      <Shell title={title}>
        <p className="text-sm text-stone-600">
          {room.status === "keluarga"
            ? tr(
                "Dipakai keluarga, tidak disewakan.",
                "Family use, not for rent.",
              )
            : tr(
                "Sedang perbaikan, belum bisa disewa.",
                "Under repair, can't be rented yet.",
              )}
        </p>
      </Shell>
      {roomPart}
      </div>
    );
  }

  const supabase = await createClient();
  const { data } = await tenanciesIn(room.code);
  // Someone living here comes first; who has booked the room next gets a card.
  const stays = (data ?? []) as unknown as Tenancy[];
  const tenancy = stays.find((s) => s.status === "active") ?? stays[0] ?? null;
  const next = stays.find((s) => s.status === "booked" && s.id !== tenancy?.id) ?? null;

  if (!tenancy) {
    const photos = LastStayPhotos({ roomId: room.id });
    const [relative, daily] = await Promise.all([relativeIn(supabase, room.id), dailyIn(supabase, room.id)]);
    return (
      <div className="space-y-6">
      {relative && (
        <p className="rounded-2xl bg-gold-100 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-300">
          {tr(
            `Dipakai kerabat ${relative.tenant} (kamar ${relative.code}), ${relative.people} orang, ${formatDate(relative.from, lang)} sampai ${formatDate(relative.until, lang)}.`,
            `Used by a relative of ${relative.tenant} (room ${relative.code}), ${relative.people} ${relative.people === 1 ? "person" : "people"}, ${formatDate(relative.from, lang)} to ${formatDate(relative.until, lang)}.`,
          )}
        </p>
      )}
      <Shell title={title}>
        <EmptyDoor code={room.code} />
      </Shell>
      {!room.blocked_reason && <DayRent code={room.code} today={todayJakarta()} {...daily} />}
      {photos}
      {roomPart}
      </div>
    );
  }

  const t = tenancy.tenant;
  const couple = tenancy.occupant_type === "married_couple";

  // For the action forms: who is acting, today's date, empty rooms, deposit paid.
  const user = await getCurrentUser();
  // Staff (cleaning) see no amounts: rent, promo and deposit show "no access".
  const owner = user.profile?.role === "owner";
  // An admin does the daily work with bills; discounts, deposits and ID photos stay with the owner.
  const runs = user.profile?.manages === true;
  const money = user.profile?.finance === true;
  const house = await isHouse();
  const src = await sources();
  const mayMarry = owner && !house && !couple && tenancy.tenant_gender !== "male" && tenancy.status === "active";
  // The parts that ask the database themselves start now, next to the questions
  // below, instead of after them. They are put in their places further down.
  const parts = {
    documents: Documents({ code: room.code, tenantId: t.id, tenancyId: tenancy.id, couple, house }),
    handover: house ? Handover({ code: room.code, tenancyId: tenancy.id }) : null,
    contract: ContractCard({ code: room.code, tenancyId: tenancy.id, name: t.full_name, whatsapp: t.whatsapp }),
    photos: RoomPhotos({ tenancyId: tenancy.id }),
    photosBefore: tenancy.status === "booked" ? LastStayPhotos({ roomId: room.id }) : null,
    discounts: owner ? Discounts({ code: room.code, tenancy, lang }) : null,
    services: tenancy.status === "active" ? TenantServicesBlock({ code: room.code, tenancyId: tenancy.id, today: todayJakarta(), minDate: tenancy.start_date, owner: runs }) : null,
  };
  const papers = runs ? loadPapers(supabase, tenancy.id) : null;
  const [{ rooms }, { data: depositRow }, { data: openBills }, guestStays, { data: guestRate }, docRules, vehicles, dayRates] =
    await Promise.all([
      listRooms(),
      supabase
        .from("invoice_overview")
        .select("paid_amount, status_label")
        .eq("tenancy_id", tenancy.id)
        .eq("kind", "deposit")
        .neq("status", "void")
        .maybeSingle(),
      supabase
        .from("invoice_overview")
        .select(INVOICE_COLUMNS)
        .eq("tenancy_id", tenancy.id)
        .in("status", ["unpaid", "partial"])
        .order("due_date"),
      loadStays(supabase, tenancy.id),
      supabase.from(src.kos).select("guest_fee_per_night, rate_couple, kos_types").maybeSingle(),
      mayMarry ? loadDocRules(supabase) : null,
      loadVehicles(supabase, t.id),
      loadDayRates(supabase, src.kos),
    ]);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  // After a room move the deposit bill sits on the earlier stay; the database
  // checks the real paid amount at move-out, so show the agreed deposit then.
  const depositPaid = depositRow
    ? Number(depositRow.paid_amount)
    : tenancy.deposit_amount;
  // A single tenant who marries can become a couple here, if the kos takes couples.
  const kosTypes = (guestRate?.kos_types ?? []) as string[];
  const coupleRules = docRules && (kosTypes.length === 0 || kosTypes.includes("pasutri")) ? docRules.couple : null;
  const term = await termOf(tenancy.id);
  const dueDay = Number((tenancy.billing_start ?? tenancy.start_date).slice(8, 10));
  // Next rent due: the first open rent bill, else the next date on the schedule.
  const anchor = tenancy.billing_start ?? tenancy.start_date;
  let nextRentDue = (openBills ?? []).find((b) => b.kind === "rent")?.due_date as string | undefined;
  nextRentDue ??= nextPeriod(anchor, term.months, addDay(today));

  const actionProps = {
    code: room.code,
    tenancyId: tenancy.id,
    tenantName: t.full_name,
    status: tenancy.status,
    isOwner: owner,
    manages: runs,
    today,
    startDate: tenancy.start_date,
    plannedEnd: tenancy.status === "active" ? room.end_date : null,
    depositPaid: owner ? depositPaid : 0,
    depositState: tenancy.deposit_amount === 0 ? ("none" as const) : depositPaid > 0 ? ("paid" as const) : ("unpaid" as const),
    emptyRooms: rooms.filter((r) => r.status === "kosong" && r.code !== room.code).map((r) => r.code),
    pasutri: coupleRules
      ? {
          currentRate: tenancy.monthly_rate,
          coupleRate: guestRate?.rate_couple ?? tenancy.monthly_rate,
          husbandKtp: coupleRules.ktp_husband,
          proof: coupleRules.marriage_proof,
        }
      : null,
  };
  const bills = runs ? (openBills ?? []).map(toInvoice) : [];

  const tenantPart = (
    <div className="space-y-6">
      <Shell title={title} quiet>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-display text-2xl font-semibold text-stone-900">
              {t.full_name}
            </p>
            <p className="mt-0.5 text-sm text-stone-600">
              {couple
                ? tr(
                    `Pasutri, suami: ${tenancy.husband_name}`,
                    `Married couple, husband: ${tenancy.husband_name}`,
                  )
                : house
                  ? term.household ? tr(`${term.household} orang`, `${term.household} people`) : tr("Penyewa rumah", "House tenant")
                : tenancy.tenant_gender === "male"
                  ? tr("Putra", "Man")
                  : tr("Putri", "Woman")}
              {t.occupation && `. ${t.occupation}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/kamar/${room.code}/ubah-penghuni`}
              className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-semibold"
            >
              {tr("Ubah data", "Edit details")}
            </Link>
            <a
              href={`https://wa.me/${t.whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="key key-green key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
            >
              WhatsApp {formatWhatsapp(t.whatsapp)}
            </a>
            {runs && (
              <Link href={`/pesan?kamar=${room.code}#kirim`} className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-semibold">
                {tr("Pesan siap kirim", "Ready-made messages")}
              </Link>
            )}
          </div>
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <Row
            label={tenancy.status === "booked" ? tr("Mulai masuk", "Moves in") : tr("Masuk sejak", "Living here since")}
            value={formatDate(tenancy.start_date, lang)}
          />
          {term.months > 1 && !room.end_date && (
            <Row label={tr("Masa sewa sampai", "Rent period ends")} value={formatDate(dayBefore(nextPeriod(anchor, term.months, addDay(today))), lang)} />
          )}
          {tenancy.status === "active" && room.end_date && (
            <Row label={tr("Rencana keluar", "Plans to leave")} value={formatDate(room.end_date, lang)} />
          )}
          {t.emergency_contact_name && (
            <Row
              label={tr("Kontak darurat", "Emergency contact")}
              value={
                t.emergency_contact_name +
                (t.emergency_contact_phone
                  ? `, ${formatWhatsapp(t.emergency_contact_phone)}`
                  : "")
              }
            />
          )}
          {vehicles.length > 0 && <Row label={tr("Kendaraan", "Vehicles")} value={<Vehicles rows={vehicles} />} />}
        </dl>

        {parts.documents}
        {parts.handover}
        {parts.contract}

        <TenancyActions {...actionProps} />
      </Shell>
      {parts.photos}
      {parts.photosBefore}
      {tenancy.status === "active" && (
        <NextTenant
          code={room.code}
          isOwner={runs}
          from={bookableFrom(room, today)}
          next={next && { id: next.id, name: next.tenant.full_name, whatsapp: next.tenant.whatsapp, start: next.start_date }}
        />
      )}
      <EndEarly {...actionProps} />
    </div>
  );

  const billsPart = (
    <Shell title={runs ? tr("Tagihan", "Bills") : tr("Layanan", "Services")} quiet>
      {papers && <OpenBills rows={bills} papers={await papers} lang={lang} />}

      <dl className={"grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 " + (runs ? "mt-6 border-t border-stone-200 pt-5" : "")}>
        <Row
          label={Number(tenancy.start_date.slice(8, 10)) === dueDay ? tr("Jatuh tempo", "Due day") : tr("Jatuh tempo (sudah digeser)", "Due day (moved)")}
          value={
            <>
              {term.months > 1 ? tr(`${formatDate(nextRentDue, lang)}, lalu tiap ${termText(term.months, tr)}`, `${formatDate(nextRentDue, lang)}, then every ${termText(term.months, tr)}`) : tr(`Tiap tanggal ${dueDay}`, `Day ${dueDay} of each month`)}
              {owner && <DueDateForm code={room.code} tenancyId={tenancy.id} current={nextRentDue ?? today} />}
            </>
          }
        />
        {!money && <Row label={tr("Sewa", "Rent") + " " + perTerm(term.months, tr)} value={<BlurredAmount />} />}
        {!money && <Row label="Deposit" value={<BlurredAmount sample="Rp000.000" />} />}
        {money && (
          <Row
            label={tr("Sewa", "Rent") + " " + perTerm(term.months, tr)}
            value={rupiah(tenancy.monthly_rate)}
          />
        )}
        {money && tenancy.intro_rate && (
          <Row
            label={tr("Harga promo", "Promo rate")}
            value={tr(
              `${rupiah(tenancy.intro_rate)} untuk ${tenancy.intro_months} bulan pertama`,
              `${rupiah(tenancy.intro_rate)} for the first ${tenancy.intro_months} months`,
            )}
          />
        )}
        {money && (
          <Row
            label="Deposit"
            value={
              tenancy.deposit_amount === 0
                ? tr("Tidak ada", "None")
                : depositRow
                  ? `${rupiah(tenancy.deposit_amount)} (${word(depositRow.status_label, lang)})`
                  : rupiah(tenancy.deposit_amount)
            }
          />
        )}
      </dl>

      {parts.discounts}

      {tenancy.status === "active" && !house && (
        <GuestStays
          code={room.code}
          tenancyId={tenancy.id}
          today={today}
          minDate={tenancy.start_date}
          rate={runs ? Number(guestRate?.guest_fee_per_night ?? 0) : null}
          stays={guestStays.map((g) => ({ ...g, rate: runs ? g.rate : 0 }))}
          other={dayRates && {
            rooms: actionProps.emptyRooms,
            // Staff only learn which of the two is offered, not the price.
            one: runs ? dayRates.one : dayRates.one && 1,
            two: runs ? dayRates.two : dayRates.two && 1,
          }}
        />
      )}

      {parts.services}

      <DepositFix {...actionProps} />
    </Shell>
  );

  return (
    <RoomTabs
      initial={tab}
      owner={runs}
      unpaid={bills.length}
      late={bills.some((b) => b.days_late > 0)}
      parts={{ penghuni: tenantPart, tagihan: billsPart, kamar: roomPart }}
    />
  );
}

const dayBefore = (iso: string) => new Date(Date.parse(iso + "T00:00:00Z") - 86_400_000).toISOString().slice(0, 10);
const addDay = (iso: string) => new Date(Date.parse(iso + "T00:00:00Z") + 86_400_000).toISOString().slice(0, 10);

// "2026-01-31" + 1 month = "2026-02-28", like Postgres date + interval.
function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

// Owner only: rent discounts on this tenancy (migration 0028).
async function Discounts({ code, tenancy, lang }: { code: string; tenancy: Tenancy; lang: Lang }) {
  const tr = pageT(lang);
  const [house, { months: term }] = await Promise.all([isHouse(), termOf(tenancy.id)]); // term: months per bill, 1 for a kos
  const supabase = await createClient();
  const [{ data: rows }, { data: bills }, { data: rules }] = await Promise.all([
    supabase
      .from("rent_discounts")
      .select("id, name, kind, value, from_period, to_period")
      .eq("tenancy_id", tenancy.id)
      .order("from_period"),
    supabase
      .from("invoice_overview")
      .select("period_index, status, paid_amount")
      .eq("tenancy_id", tenancy.id)
      .eq("kind", "rent"),
    supabase.from("prepay_rules").select("months, kind, value").order("months"),
  ]);
  const ahead = (m: number) => (house ? termText(m, tr) : tr(`${m} bulan`, `${m} months`));
  const rulesText = (rules ?? [])
    .map((r) =>
      r.kind === "percent"
        ? `${ahead(r.months)} −${r.value}%`
        : tr(`${ahead(r.months)} −${rupiah(Number(r.value))}/bulan`, `${ahead(r.months)} −${rupiah(Number(r.value))}/month`),
    )
    .join(" · ");
  const anchor = tenancy.billing_start ?? tenancy.start_date;
  const due = (n: number) => formatDate(addMonths(anchor, (n - 1) * term), lang);
  // Months already (partly) paid can't get a discount any more.
  const paidUpTo = Math.max(
    0,
    ...(bills ?? [])
      .filter((b) => b.status === "paid" || b.status === "partial" || Number(b.paid_amount) > 0)
      .map((b) => Number(b.period_index)),
  );
  const periods = Array.from({ length: Math.max(3, Math.ceil(13 / term)) }, (_, i) => paidUpTo + 1 + i).map((n) => ({
    n,
    label: tr(`Mulai ${due(n)}`, `From ${due(n)}`),
  }));
  const items = (rows ?? []).map((d) => {
    const v = Number(d.value);
    const summary =
      d.kind === "percent"
        ? tr(`Diskon ${v}%`, `${v}% off`)
        : d.kind === "amount"
          ? term === 1 ? tr(`Potongan ${rupiah(v)}/bulan`, `${rupiah(v)} off per month`) : tr(`Potongan ${rupiah(v)} ${perTerm(term, tr)}`, `${rupiah(v)} off ${perTerm(term, tr)}`)
          : term === 1 ? tr(`Harga promo ${rupiah(v)}/bulan`, `Promo price ${rupiah(v)} per month`) : tr(`Harga promo ${rupiah(v)} ${perTerm(term, tr)}`, `Promo price ${rupiah(v)} ${perTerm(term, tr)}`);
    const count = d.to_period - d.from_period + 1;
    const months =
      count === 1
        ? tr(`tagihan ${due(d.from_period)}`, `bill due ${due(d.from_period)}`)
        : `${term === 1 ? tr(`${count} bulan`, `${count} months`) : termText(count * term, tr)}, ${due(d.from_period)} – ${due(d.to_period)}`;
    return { id: d.id as string, name: d.name as string, summary, months };
  });
  return (
    <>
      <RentDiscounts code={code} tenancyId={tenancy.id} items={items} periods={periods} term={term} />
      {tenancy.status === "active" && 2 * term <= AHEAD_MAX && (
        <div className="mt-3">
          <PrepayForm
            code={code}
            tenancyId={tenancy.id}
            today={todayJakarta()}
            term={term}
            rules={rulesText ? tr(`Potongan bayar di muka: ${rulesText}.`, `Prepay discounts: ${rulesText}.`) : tr("Belum ada potongan bayar di muka. Atur di Pengaturan.", "No prepay discounts yet. Set them in Settings.")}
          />
        </div>
      )}
    </>
  );
}

// Owner only: the ID documents, with short-lived links and add/replace.
async function Documents({
  code,
  tenantId,
  tenancyId,
  couple,
  house,
}: {
  code: string;
  tenantId: string;
  tenancyId: string;
  couple: boolean;
  house: boolean;
}) {
  const user = await getCurrentUser();
  if (user.profile?.role !== "owner") return null;

  const supabase = await createClient();
  const { data: docs } = await supabase
    .from("tenant_documents")
    .select("id, doc_type, storage_path, verified_at")
    .eq("tenant_id", tenantId)
    .order("uploaded_at");
  const list = docs ?? [];
  const { data: signed } = list.length
    ? await supabase.storage.from("tenant-docs").createSignedUrls(
        list.map((d) => d.storage_path),
        300,
      )
    : { data: [] };

  return (
    <DocumentManager
      code={code}
      tenantId={tenantId}
      tenancyId={tenancyId}
      couple={couple}
      house={house}
      docs={list.map((d, i) => ({
        id: d.id,
        type: d.doc_type,
        url: signed?.[i]?.signedUrl ?? null,
        verified: Boolean(d.verified_at),
      }))}
    />
  );
}

// What the PDF buttons need: how to pay (in the bill's message) and the last
// payments, each with its receipt.
async function loadPapers(supabase: Awaited<ReturnType<typeof createClient>>, tenancyId: string) {
  const [{ data: s }, payouts, templates, { data: paid }, { data: payments }] = await Promise.all([
    supabase.from("property_settings").select("property_name, bank_name, bank_account_number, bank_account_holder").maybeSingle(),
    listPayouts(supabase),
    loadTemplates(supabase),
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).eq("tenancy_id", tenancyId).in("status", ["paid", "partial"]),
    supabase
      .from("payments")
      .select("id, amount, paid_on, invoice_id, invoice:invoices!inner(tenancy_id)")
      .eq("invoice.tenancy_id", tenancyId)
      .is("voided_at", null)
      .order("paid_on", { ascending: false })
      .order("recorded_at", { ascending: false })
      .limit(3),
  ]);
  const billOf = new Map((paid ?? []).map((b) => [b.id as string, toInvoice(b)]));
  return {
    bank: {
      name: s?.bank_name ?? null,
      number: s?.bank_account_number ?? null,
      holder: s?.bank_account_holder ?? null,
      kos: s?.property_name ?? null,
      extra: payouts.map(payoutLine),
      templates,
    },
    receipts: (payments ?? []).flatMap((p) => {
      const inv = billOf.get(p.invoice_id);
      if (!inv) return [];
      const text = receiptText(inv, { amount: Number(p.amount), paid_on: p.paid_on }, nextDueOf(inv), bodyOf("kwitansi", templates), s?.property_name ?? "kos");
      return [{ id: p.id as string, amount: Number(p.amount), paidOn: p.paid_on as string, inv, text }];
    }),
  };
}

function OpenBills({ rows, papers, lang }: { rows: InvoiceRow[]; papers: Awaited<ReturnType<typeof loadPapers>>; lang: Lang }) {
  const tr = pageT(lang);
  return (
    <div>
      <h3 className="text-base text-stone-700">
        {tr("Tagihan belum lunas", "Unpaid bills")}
      </h3>
      {rows.length === 0 ? (
        <p className="mt-1 text-sm text-stone-600">
          {tr(
            "Tidak ada. Semua tagihan sudah lunas.",
            "None. Every bill is paid.",
          )}
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Link
                href={`/pembayaran/${r.id}`}
                className="flex min-h-12 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-stone-50 px-3 py-2 ring-1 ring-stone-200 hover:bg-white"
              >
                <span className="min-w-0 text-sm text-stone-800">
                  {invoiceTitle(r, lang)}
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className={
                      "rounded-full px-2 py-0.5 text-xs font-semibold " +
                      STATUS_CHIP[r.status_label]
                    }
                  >
                    {word(r.status_label, lang)}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-stone-900">
                    {rupiah(r.remaining)}
                  </span>
                </span>
              </Link>
              <SendFile
                href={`/pembayaran/${r.id}/pdf`}
                label={tr("Tagihan PDF", "Bill PDF")}
                text={reminderText(r, papers.bank)}
                chat={waLink(reminderText(r, papers.bank), r.whatsapp)}
                className={buttonQuiet + " shrink-0"}
              />
            </li>
          ))}
        </ul>
      )}
      {papers.receipts.length > 0 && (
        <>
          <div className="mb-3 mt-6 flex items-center justify-between gap-3">
            <h3 className="text-base text-stone-700">{tr("Pembayaran terakhir", "Latest payments")}</h3>
            <Link href="/pembayaran?tab=riwayat" className="key key-plain key-small inline-flex min-h-11 items-center text-sm font-semibold rounded-lg px-3">
              {tr("Lihat semua", "See all")}
            </Link>
          </div>
          <ul className="space-y-2">
            {papers.receipts.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Link
                  href={`/pembayaran/${p.inv.id}`}
                  className="flex min-h-12 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-stone-50 px-3 py-2 ring-1 ring-stone-200 hover:bg-white"
                >
                  <span className="min-w-0 text-sm text-stone-800">
                    {formatDate(p.paidOn, lang)}, {invoiceTitle(p.inv, lang)}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-stone-900">{rupiah(p.amount)}</span>
                </Link>
                <SendFile
                  href={`/pembayaran/${p.inv.id}/pdf?bayar=${p.id}`}
                  label={tr("Kwitansi PDF", "Receipt PDF")}
                  text={p.text}
                  chat={waLink(p.text, p.inv.whatsapp)}
                  className={buttonQuiet + " shrink-0"}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// quiet: the tab above already names this part, so only screen readers get
// the title.
function Shell({
  title,
  quiet = false,
  children,
}: {
  title: string;
  quiet?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="slab rounded-2xl bg-white p-5 sm:p-6">
      <h2 className={quiet ? "sr-only" : "mb-3 text-lg"}>{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-stone-100 pb-2 sm:block sm:border-0 sm:pb-0">
      <dt className="text-stone-500">{label}</dt>
      <dd className="font-medium text-stone-900 sm:mt-0.5">{value}</dd>
    </div>
  );
}

function Vehicles({ rows }: { rows: Vehicle[] }) {
  return (
    <>
      {rows.map((v) => (
        <span key={v.id} className="block">
          {[v.kind, v.plate === "-" ? "" : v.plate].filter(Boolean).join(" ")}
          {v.note && <span className="font-normal text-stone-600">, {v.note}</span>}
        </span>
      ))}
    </>
  );
}

// Tenant services (galon, gas, laundry…) for the current stay.
async function TenantServicesBlock({ code, tenancyId, today, minDate, owner }: { code: string; tenancyId: string; today: string; minDate: string; owner: boolean }) {
  const supabase = await createClient();
  const [{ data: svc }, { data: jobs }] = await Promise.all([
    supabase.from("services").select("id, name, unit_label, unit_price").eq("kind", "tenant").eq("active", true).order("sort").order("created_at"),
    supabase
      .from("service_jobs")
      .select("id, done_on, quantity, amount, service:services!inner(name, unit_label)")
      .eq("tenancy_id", tenancyId)
      .order("done_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
  ]);
  return (
    <TenantServices
      code={code}
      tenancyId={tenancyId}
      today={today}
      minDate={minDate}
      options={(svc ?? []).map((s) => ({ id: s.id, name: s.name, unit: s.unit_label ?? "", price: owner ? Number(s.unit_price) : null }))}
      jobs={((jobs ?? []) as unknown as { id: string; done_on: string; quantity: number; amount: number; service: { name: string; unit_label: string | null } }[]).map((j) => ({
        id: j.id,
        done_on: j.done_on,
        name: j.service.name,
        quantity: Number(j.quantity),
        unit: j.service.unit_label ?? "",
        amount: owner ? Number(j.amount) : null,
      }))}
      owner={owner}
    />
  );
}

// An empty room by the day: who has it from today on, and what owner and admin
// need for the form. A caretaker sees the guests without amounts.
async function dailyIn(supabase: Awaited<ReturnType<typeof createClient>>, roomId: string): Promise<{ one: number | null; two: number | null; stays: DayStay[]; runs: boolean }> {
  const { profile, plan } = await getCurrentUser();
  const runs = profile?.manages === true && plan?.can_write !== false;
  const [rule, guests, { data: money }] = await Promise.all([
    runs && planHas(plan, "pro") && !(await isHouse()) ? loadDayRent(supabase) : null,
    dayGuests(supabase, todayJakarta()),
    supabase.from("day_rents").select("id, amount, ktp_path").eq("room_id", roomId).is("cancelled_on", null).order("start_date", { ascending: false }).limit(50),
  ]);
  const here = guests.filter((g) => g.room_id === roomId), paid = new Map(((money ?? []) as DayMoney[]).map((m) => [m.id, m]));
  const paths = profile?.role === "owner" ? here.flatMap((g) => paid.get(g.id)?.ktp_path ?? []) : [];
  const { data: signed } = paths.length ? await supabase.storage.from("tenant-docs").createSignedUrls(paths, 300) : { data: [] };
  return {
    runs, one: rule?.on ? rule.one : null, two: rule?.on ? rule.two : null,
    stays: here.map((g) => {
      const m = paid.get(g.id);
      return { id: g.id, name: g.guest_name, whatsapp: g.whatsapp, people: g.people, days: g.days, from: g.start_date, until: new Date(Date.parse(g.start_date + "T00:00:00Z") + g.days * 864e5).toISOString().slice(0, 10), amount: m ? Number(m.amount) : null, receipt: profile?.manages === true, ktp: signed?.find((x) => x.path === m?.ktp_path)?.signedUrl ?? null };
    }),
  };
}
