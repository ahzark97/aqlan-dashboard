import { isCleaner, isOwner, manages, seesReports, sources } from "@/lib/auth";
import Link from "next/link";
import { ListTodo, CalendarDays, BarChart3, BedDouble, Hammer, MessageCircle, ReceiptText, UserPlus, Wallet, Wind, Wrench, Zap, type LucideIcon, AlarmClock, Users, MessageSquareText } from "lucide-react";
import { cache, Suspense } from "react";
import { listRooms, rentableCount } from "@/lib/rooms";
import { isHouse } from "@/lib/house";
import { dayStays } from "@/lib/relative-stays";
import { Building, countByStatus, DayLegend, DueLegend } from "@/components/building";
import { duesByTenancy, weekFrom, type RoomDues } from "@/lib/dues";
import { PageHeader } from "@/components/page-header";
import { SetupChecklist } from "./setup-checklist";
import { createClient } from "@/lib/supabase/server";
import { formatDate, rupiah, shortDate } from "@/lib/format";
import { INVOICE_COLUMNS, invoiceKind, invoiceTitle, reminderText, toInvoice, todayJakarta, waLink, type Bank, type InvoiceRow } from "@/lib/invoices";
import { BillIcon, EmptyState, Panel, RoomBadge, StatusText, SummaryStrip, WhatsAppIcon, buttonQuiet } from "@/components/ledger";
import { DesktopTitle } from "@/components/desktop-title";
import { purgeDueDocuments } from "@/lib/doc-purge";
import { ShieldCheck } from "lucide-react";
import { DailyTip, Greeting } from "./greeting";
import { KosStrip } from "./kos-strip";
import { StaffTasks } from "./staff-tasks";
import { ProTag } from "@/components/plan-tag";
import { getCurrentUser } from "@/lib/auth";
import { isProPage, planHas } from "@/lib/plan";
import { WeekMoves } from "./week-moves";
import { getT, titled, pageT } from "@/lib/i18n";
import { locale, named, costText, type Lang } from "@/lib/i18n-shared";
import { dayIncome } from "@/lib/day-rent";
import { listPayouts, payoutLine } from "@/lib/payout";
import { bodyOf, fillTemplate, loadTemplates } from "@/lib/templates";
import { allowedShortcuts, pickShortcuts, type ShortcutKey } from "@/lib/shortcuts";
import { ShortcutsEditor } from "./shortcuts-editor";
import { OldNotes } from "./old-notes";
import { Friends } from "@/components/friends";
import { TrialOffer } from "./trial-offer";

export const generateMetadata = () => titled("Dashboard", "Dashboard");

// Started at the top of the page and shared, so nothing below waits its turn.
const makeBills = cache(async () => {
  const supabase = await createClient();
  // Rent bills due in the next 7 days and this month's building bills (both
  // idempotent).
  await Promise.all([supabase.rpc("generate_due_invoices", { p_horizon_days: 7 }), supabase.rpc("generate_monthly_bills")]);
});
const daily = cache(async () => dayStays(await createClient()));

export default async function DashboardPage() {
  const [{ t }, owner, runs, reports] = await Promise.all([getT(), isOwner(), manages(), seesReports()]);
  if (runs) void makeBills();
  void daily();
  // A new kos starts with the setup card; once someone lives there, the
  // people to chase come first and the card waits below.
  const started = owner && (await listRooms()).rooms.some((r) => r.status === "terisi" || r.status === "dipesan");
  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Computers get the full name in the tab; phones keep "Kozin | Dashboard". */}
      <DesktopTitle title={t("Kozin | Aplikasi Manajemen Kos", "Kozin | Kos Management App")} />
      <PageHeader pic="panel"
        title="Dashboard"
        subtitle={
          <Suspense fallback={t("Ringkasan kos.", "Kos overview.")}>
            <Today />
          </Suspense>
        }
      >
        <Suspense fallback={null}>
          <KosStrip owner={owner} />
        </Suspense>
      </PageHeader>

      <Suspense fallback={<div className="h-24 rounded-2xl bg-chrome sm:h-20" />}>
        <Greeting owner={runs} />
      </Suspense>

      {/* Staff (cleaning) see rooms and facilities, never money. */}
      {owner && !started && <SetupChecklist />}
      {owner && !started && <OldNotes />}

      <Suspense fallback={null}>
        <WeekMoves />
      </Suspense>

      {/* An admin works with bills, but the income is only for who may see reports. */}
      {owner || (runs && reports) ? <MoneyPanel started={started || !owner} /> : <StaffTasks />}

      {started && <SetupChecklist />}

      <Shortcuts owner={runs} reports={reports} />

      {owner && (
        <Suspense fallback={null}>
          <IdPhotoNotice />
        </Suspense>
      )}

      {runs && (
        <Suspense fallback={null}>
          <ReportNotice />
        </Suspense>
      )}
      {runs && <FacilityNotice />}

      {!owner && !(runs && reports) && <OccupancyPanel />}

      <DailyTip owner={runs} />

      {owner && (
        <Suspense fallback={null}>
          <TrialOffer />
        </Suspense>
      )}
    </div>
  );
}

async function OccupancyPanel({ dues }: { dues?: RoomDues }) {
  const [{ rooms, error }, { t, lang }, house, stays] = await Promise.all([listRooms(), getT(), isHouse(), daily()]);
  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {t("Data kamar tidak terbaca. Muat ulang halaman.", "Room data can't be read. Reload the page.")}
      </div>
    );
  }
  const counts = countByStatus(rooms);
  const total = rentableCount(rooms);
  const pctFull = total ? Math.round((counts.terisi / total) * 100) : 0;

  return (
    <section
      aria-labelledby="okupansi"
      className="slab tint-card @container rounded-2xl bg-white p-5 sm:p-6"
    >
      <div className="grid items-center gap-6 @xl:grid-cols-[1fr_1.15fr]">
      <div>
        <h2 id="okupansi" className="text-base font-semibold text-stone-600">
          {t("Kamar terisi", "Rooms occupied")}
        </h2>
        <p className="mt-1 font-display text-5xl font-bold leading-none tracking-tight text-emerald-800 tabular sm:text-6xl">
          {counts.terisi}
          <span className="text-3xl font-semibold text-stone-400 sm:text-4xl">/{total}</span>
        </p>
        <div className="mt-4 h-2.5 max-w-xs overflow-hidden rounded-full bg-stone-100" role="img" aria-label={t(`${pctFull}% kamar terisi`, `${pctFull}% of rooms occupied`)}>
          <span className="block h-full rounded-full bg-emerald-600 transition-[width] duration-700" style={{ width: `${pctFull}%` }} />
        </div>
        <p className="mt-3 text-sm text-stone-600">
          {pctFull === 100 && <span className="mr-1 font-semibold text-emerald-700">{t("Penuh!", "Full house!")}</span>}
          {counts.kosong} {t("kamar kosong siap disewakan", "empty rooms ready to rent")}
          {counts.dipesan > 0 && `, ${counts.dipesan} ${t("sudah dipesan", "booked")}`}.
        </p>
        <Link
          href="/kamar"
          className="key key-teal key-small mt-5 inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-semibold"
        >
          {t("Lihat semua kamar", "See all rooms")}
        </Link>
      </div>
      <div className="space-y-4">
        <Building street={house} rooms={rooms} size="sm" lang={lang} dues={dues} stays={stays} />
        <DueLegend rooms={rooms} dues={dues} lang={lang} />
        <DayLegend stays={stays} lang={lang} />
      </div>
      </div>
    </section>
  );
}


// Who to chase and the room map first, then this month's figures and the
// operating costs due.
async function MoneyPanel({ started }: { started: boolean }) {
  const house = await isHouse();
  const supabase = await createClient();
  const { t, lang } = await getT();
  const MONTH = new Intl.DateTimeFormat(locale(lang), { month: "long", year: "numeric", timeZone: "UTC" });
  await makeBills();

  const today = todayJakarta();
  const monthStart = today.slice(0, 8) + "01";
  const weekEnd = weekFrom(today);
  // Everything at once: each extra wait is a trip to the database and back.
  const [{ data: paid, error: paidErr }, { data: open, error: openErr }, { data: settings }, { data: spent }, { data: billsDue }, payouts, templates, daily] = await Promise.all([
    supabase
      .from("payments")
      .select("amount, invoice:invoices!inner(kind)")
      .is("voided_at", null)
      .neq("method", "deposit")
      .gte("paid_on", monthStart)
      .lte("paid_on", today),
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("status", ["unpaid", "partial"]).order("due_date"),
    supabase.from("property_settings").select("property_name, bank_name, bank_account_number, bank_account_holder, evict_warn_days").maybeSingle(),
    supabase.from("expenses").select("amount").gte("paid_on", monthStart).lte("paid_on", today),
    supabase
      .from("expenses")
      .select("id, description, category, amount, due_date, recurring:recurring_bills(name_en)")
      .is("paid_on", null)
      .not("due_date", "is", null)
      .lte("due_date", weekEnd)
      .order("due_date"),
    listPayouts(supabase),
    loadTemplates(supabase),
    dayIncome(supabase, monthStart, today),
  ]);
  const free = !planHas((await getCurrentUser()).plan, "pro");
  const expenses = (spent ?? []).reduce((s, e) => s + Number(e.amount ?? 0), 0);
  if (paidErr || openErr) {
    return (
      <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {t("Data pembayaran tidak terbaca. Muat ulang halaman.", "Payment data can't be read. Reload the page.")}
      </p>
    );
  }

  // Deposits are money held for the tenant, not income.
  let income = daily.reduce((s, d) => s + d.amount, 0);
  let deposits = 0;
  for (const p of (paid ?? []) as unknown as { amount: string; invoice: { kind: string } }[]) {
    if (p.invoice.kind === "deposit") deposits += Number(p.amount);
    else income += Number(p.amount);
  }
  const rows = (open ?? []).map(toInvoice);
  const late = rows.filter((r) => r.status_label === "Terlambat");
  // A booking's first bills can be due weeks from now; they stay on Pembayaran.
  const upcoming = rows.filter((r) => r.status_label !== "Terlambat" && r.due_date <= weekEnd);
  const arrears = late.reduce((s, r) => s + r.remaining, 0);
  // Rent unpaid for the owner's forced move-out days (Pengaturan → Denda).
  const warnDays = Number(settings?.evict_warn_days ?? 7);
  const chase = [...late, ...upcoming];
  const bank: Bank = {
    name: settings?.bank_name ?? null,
    number: settings?.bank_account_number ?? null,
    holder: settings?.bank_account_holder ?? null,
    kos: settings?.property_name ?? null,
    extra: payouts.map(payoutLine),
    templates,
  };

  const net = income - expenses;
  const due = billsDue ?? [];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="grid grid-cols-1 items-start gap-6 sm:gap-8 lg:grid-cols-2">
        {/* Phones: chase list, map, costs. Computers: costs fill the space under the list. */}
        <div className="contents lg:block lg:space-y-8">
          <div className="order-1">
            <Panel
              title={t("Perlu ditagih minggu ini", "To collect this week")}
              id="late"
              action={<Link href="/pembayaran" className="key key-plain key-small inline-flex min-h-11 items-center text-sm font-semibold rounded-lg px-3">{t("Semua tagihan", "All bills")}</Link>}
            >
              {chase.length === 0 ? (
                <>
                {started && <Friends of="bills" />}
                <EmptyState small pic="calendar">{t("Tidak ada yang terlambat atau jatuh tempo dalam 7 hari.", "Nothing is late or due in the next 7 days.")}</EmptyState>
                </>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {chase.slice(0, CHASE_ROWS).map((r) => (
                    <ChaseRow key={r.id} inv={r} bank={bank} lang={lang} warn={r.kind === "rent" && r.days_late > 0 && r.days_late >= warnDays} />
                  ))}
                  {chase.length > CHASE_ROWS && (
                    <li>
                      <Link href="/pembayaran" className="block px-4 py-3.5 text-sm font-semibold text-emerald-800 hover:bg-stone-50 sm:px-5">
                        {t(`${chase.length - CHASE_ROWS} tagihan lagi`, `${chase.length - CHASE_ROWS} more bill${chase.length - CHASE_ROWS === 1 ? "" : "s"}`)}
                      </Link>
                    </li>
                  )}
                </ul>
              )}
              {/* almost done: the house and the cat come out for the last two */}
              {chase.length > 0 && chase.length <= FRIENDS_AT && <div className="border-t border-stone-100 pb-3"><Friends of="bills" left={chase.length} /></div>}
            </Panel>
          </div>
          <div className="order-3">
            <Panel
              title={t("Biaya operasional", "Operating costs")}
              id="bills"
              action={<span className="flex items-center gap-2">{free && <ProTag />}<Link href="/bill" className="key key-plain key-small inline-flex min-h-11 items-center text-sm font-semibold rounded-lg px-3">{t("Buka Biaya operasional", "Open Operating costs")}</Link></span>}
            >
              {due.length === 0 ? (
                <EmptyState small pic="bills">{t("Tidak ada biaya operasional yang jatuh tempo dalam 7 hari.", "No operating costs due in the next 7 days.")}</EmptyState>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {due.map((b) => {
                    const isLate = b.due_date! < today;
                    return (
                      <li key={b.id}>
                        <Link href="/bill" className="flex items-center gap-3 px-4 py-4 hover:bg-stone-50 sm:px-5">
                          <BillIcon category={b.category} name={b.description} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-stone-900">
                              {costText(named(b.description, (b.recurring as unknown as { name_en: string | null } | null)?.name_en, lang), b.category, house)}
                            </span>
                            <span className="block text-sm text-stone-600">{t("Jatuh tempo", "Due")} {formatDate(b.due_date, lang)}</span>
                          </span>
                          <span className="text-right">
                            <span className={"block font-display text-lg font-medium tabular-nums " + (b.amount == null ? "text-gold-700" : "text-stone-900")}>
                              {b.amount == null ? t("Isi nominal", "Enter amount") : rupiah(Number(b.amount))}
                            </span>
                            <StatusText label={isLate ? "Terlambat" : "Belum bayar"} lang={lang} />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>
        </div>
        <div className="order-2 min-w-0">
          <OccupancyPanel dues={duesByTenancy(rows, weekEnd)} />
        </div>
      </div>

      <SummaryStrip
        heading={<h2 className="text-lg">{MONTH.format(new Date(monthStart + "T00:00:00Z"))}</h2>}
        figures={[
          {
            label: t("Pemasukan", "Income"),
            value: rupiah(income),
            note: deposits > 0 ? t(`Belum termasuk deposit ${rupiah(deposits)}`, `Excludes deposits of ${rupiah(deposits)}`) : t("Sewa dan biaya lain", "Rent and other fees"),
            href: "/pembayaran?tab=riwayat",
          },
          { label: t("Biaya operasional", "Operating costs"), value: rupiah(expenses), note: t("Sudah dibayar", "Paid"), href: "/bill" },
          { lead: true, label: t("Sisa", "Left over"), value: rupiah(net), note: t("Pemasukan dikurangi biaya operasional", "Income minus bills"), tone: net >= 0 ? "good" : "alert" },
          {
            label: t("Tunggakan", "Arrears"),
            value: rupiah(arrears),
            note: late.length ? t(`${late.length} tagihan terlambat`, `${late.length} late bill${late.length === 1 ? "" : "s"}`) : t("Tidak ada yang terlambat", "Nothing is late"),
            href: "/pembayaran",
            tone: late.length ? "alert" : "plain",
          },
        ]}
      />

    </div>
  );
}

// The dashboard shows the first few; the rest are on Pembayaran.
const CHASE_ROWS = 6;
const FRIENDS_AT = 2; // bills left when the house and the cat show up

// One line per bill: who, how much, how late, and the WhatsApp message to
// send. Tap the name to mark it paid. From the owner's forced move-out days
// on (warn), the message becomes a warning and the room page is offered.
function ChaseRow({ inv, bank, lang, warn }: { inv: InvoiceRow; bank: Bank; lang: Lang; warn: boolean }) {
  const t = pageT(lang);
  const late = inv.days_late > 0;
  const text = warn
    ? fillTemplate(bodyOf("peringatan", bank.templates), {
        nama: inv.tenant_name.split(" ")[0],
        tagihan: invoiceTitle(inv).toLowerCase(),
        kamar: inv.room_code,
        kos: bank.kos || "kos",
        jumlah: rupiah(inv.remaining),
        telat: String(inv.days_late),
      })
    : reminderText(inv, bank);
  const action = warn ? t("Peringatkan", "Warn") : t("Ingatkan", "Remind");
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <RoomBadge code={inv.room_code} />
      <div className="min-w-0 flex-1">
        <Link href={`/pembayaran/${inv.id}`} className="group block">
          <span className="block truncate font-medium text-stone-900 underline decoration-stone-300 underline-offset-4">{inv.tenant_name}</span>
          <span className="block text-sm text-stone-600">
            <span className="font-medium tabular-nums text-stone-900">{rupiah(inv.remaining)}</span>
            {inv.kind !== "rent" && ` ${invoiceKind(inv, lang).toLowerCase()}`},{" "}
            <span className={late ? "font-medium text-red-700" : ""}>
              {late
                ? t(`telat ${inv.days_late} hari`, `${inv.days_late} day${inv.days_late === 1 ? "" : "s"} late`)
                : t(`tempo ${shortDate(inv.due_date, lang)}`, `due ${shortDate(inv.due_date, lang)}`)}
            </span>
          </span>
        </Link>
        {warn && (
          <Link href={`/kamar/${inv.room_code}#keluar-paksa`} className="key key-plain key-danger key-small mt-1 inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-semibold">
            {t("Opsi keluar paksa", "Consider a forced move-out")}
          </Link>
        )}
      </div>
      <a
        href={waLink(text, inv.whatsapp)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${action} ${inv.tenant_name}, WhatsApp`}
        title={`${action} ${inv.tenant_name}`}
        className={buttonQuiet + " shrink-0 max-sm:w-11 max-sm:px-0"}
      >
        <WhatsAppIcon />
        <span className="max-sm:hidden">{action}</span>
      </a>
    </li>
  );
}

// Only shows when an item is broken or needs repair.
async function FacilityNotice() {
  const supabase = await createClient();
  const { t } = await getT();
  const { data } = await supabase
    .from("facility_items")
    .select("id, room:rooms(code)")
    .neq("condition", "tersedia");
  const list = (data ?? []) as unknown as { id: string; room: { code: string } | null }[];
  if (!list.length) return null;
  const places = [...new Set(list.map((i) => (i.room ? t(`kamar ${i.room.code}`, `room ${i.room.code}`) : t("area bersama", "shared area"))))];
  return (
    <Link
      href="/fasilitas#issues"
      className="slab slab-lift flex items-center justify-between gap-4 rounded-2xl bg-white px-5 py-4 hover:bg-stone-50"
    >
      <span>
        <span className="block font-semibold text-stone-900">
          {t(`${list.length} barang perlu perbaikan atau diganti`, `${list.length} item${list.length === 1 ? "" : "s"} need repair or replacement`)}
        </span>
        <span className="block text-sm text-stone-600">
          {t("Di", "In")} {places.slice(0, 4).join(", ")}
          {places.length > 4 ? t(", dan lainnya", ", and more") : ""}
        </span>
      </span>
      <span className="shrink-0 text-sm font-semibold text-emerald-800">{t("Lihat fasilitas", "See facilities")}</span>
    </Link>
  );
}

// Under the title: today's date at the kos.
async function Today() {
  const { lang } = await getT();
  const day = new Date(todayJakarta() + "T00:00:00Z");
  return <>{new Intl.DateTimeFormat(locale(lang), { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(day)}</>;
}

// One tap to the place where each frequent job is done: the token list to
// top up electricity, the AC service list, and so on. AC tiles show how many
// units are due, from the same rule as the Fasilitas page.
async function Shortcuts({ owner, reports }: { owner: boolean; reports: boolean }) {
  const supabase = await createClient();
  const [src, cleaner] = await Promise.all([sources(), isCleaner()]);
  const [{ t }, { data: kos }, { data: prefs }] = await Promise.all([
    getT(),
    supabase.from(src.kos).select("caretaker_name, caretaker_phone").maybeSingle(),
    supabase.from("user_preferences").select("dashboard_shortcuts").maybeSingle(),
  ]);
  const caretaker = kos?.caretaker_name?.trim() || t("penjaga kos", "the caretaker");
  const tint = ["bg-emerald-100 text-emerald-800", "bg-gold-100 text-gold-700"];
  type Shortcut = { href: string; label: string; note: string; icon: LucideIcon; external?: boolean };
  const chat: Shortcut | null = kos?.caretaker_phone
    ? { href: `https://wa.me/${kos.caretaker_phone}`, label: t(`Chat ${caretaker}`, `Chat ${caretaker}`), note: t("WhatsApp penjaga kos", "Caretaker on WhatsApp"), icon: MessageCircle, external: true }
    : owner
      ? { href: "/pengaturan?tab=tim#s-commission", label: t(`Chat ${caretaker}`, `Chat ${caretaker}`), note: t("Isi nomor WhatsApp-nya dulu", "Add their WhatsApp number first"), icon: MessageCircle }
      : null;
  const rent: Shortcut = { href: "/pembayaran", label: t("Tagih sewa", "Collect rent"), note: t("Tandai lunas, kirim pengingat", "Mark paid, send reminders"), icon: Wallet };
  const tenant: Shortcut = { href: "/kamar", label: t("Tambah penghuni", "Add a tenant"), note: t("Pilih kamar kosong", "Pick an empty room"), icon: UserPlus };
  const token: Shortcut = { href: "/fasilitas#token", label: t("Isi token listrik", "Top up electricity"), note: t("Nomor meter siap disalin", "Meter numbers ready to copy"), icon: Zap };
  const repairs: Shortcut = { href: "/fasilitas#issues", label: t("Barang rusak", "Repairs"), note: t("Catat dan pantau perbaikan", "Log and track repairs"), icon: Wrench };
  const bills: Shortcut = { href: "/bill", label: t("Bayar biaya operasional", "Pay operating costs"), note: t("Listrik, internet, air", "Power, internet, water"), icon: ReceiptText };
  const rooms: Shortcut = { href: "/kamar", label: t("Lihat kamar", "See rooms"), note: t("Denah dan penghuni", "Map and tenants"), icon: BedDouble };
  const report: Shortcut = { href: "/laporan#detail", label: t("Laporan bulan ini", "This month's report"), note: t("Salin ringkasan untuk grup", "Copy the summary for the group"), icon: BarChart3 };
  const upkeep: Shortcut = { href: "/fasilitas#servis", label: t("Catat servis gedung", "Record building upkeep"), note: t("Kuras toren, pest control…", "Tank cleaning, pest control…"), icon: Hammer };
  const ac: Shortcut = { href: "/fasilitas#ac", label: t("Servis AC", "AC service"), note: t("Jadwal dan kontak teknisi", "Schedule and technician"), icon: Wind };
  const late: Shortcut = { href: "/pembayaran#late", label: t("Sewa telat", "Overdue rent"), note: t("Siapa yang belum bayar", "Who hasn't paid yet"), icon: AlarmClock };
  const tenants: Shortcut = { href: "/kamar#penghuni", label: t("Daftar penghuni", "Tenant list"), note: t("Kontak dan masa sewa", "Contacts and lease dates"), icon: Users };
  const messages: Shortcut = { href: "/pesan#kirim", label: t("Kirim pesan WhatsApp", "Send a WhatsApp message"), note: t("Calon penyewa dan penghuni", "Prospects and tenants"), icon: MessageSquareText };
  const tasks: Shortcut = owner
    ? { href: "/tugas?tambah=1", label: t("Tambah tugas", "Add a task"), note: t("Untuk Anda atau staf", "For you or your staff"), icon: ListTodo }
    : { href: "/tugas", label: t("Tugas", "Tasks"), note: t("Yang perlu dikerjakan", "What needs doing"), icon: ListTodo };
  const calendar: Shortcut = { href: "/kamar/kalender", label: t("Kalender kamar", "Room calendar"), note: t("Kapan kamar kosong", "When rooms are empty"), icon: CalendarDays };
  // Each user's own picks (Atur), or the built-in set: owners lead with
  // money, staff with daily jobs. Staff never get money pages.
  const chatTile: Shortcut = chat ?? { href: "/kamar", label: t(`Chat ${caretaker}`, `Chat ${caretaker}`), note: t("Nomor belum diisi pemilik", "The owner hasn't added the number"), icon: MessageCircle };
  const all: Record<ShortcutKey, Shortcut> = { rent, late, report, tenant, tenants, upkeep, repairs, bills, token, ac, rooms, chat: chatTile, messages, tasks, calendar };
  const picked = pickShortcuts(prefs?.dashboard_shortcuts as string[] | null, owner, reports, cleaner);
  const links = picked.map((k) => all[k]);
  const free = !planHas((await getCurrentUser()).plan, "pro");
  const cols = links.length >= 6 ? "sm:grid-cols-3" : links.length === 5 ? "sm:grid-cols-3 lg:grid-cols-5" : "sm:grid-cols-4";
  return (
    <section aria-labelledby="pintas">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 px-1">
        <h2 id="pintas" className="text-lg">
          {t("Jalan pintas", "Shortcuts")}
        </h2>
        <ShortcutsEditor items={allowedShortcuts(owner, reports, cleaner).map((k) => ({ key: k, label: all[k].label }))} current={picked} />
      </div>
      <ul className={"grid grid-cols-2 gap-2 " + cols}>
        {links.map((l, i) => (
          <li key={l.href + l.label}>
            {(() => {
              const body = (
              <>
              <span className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-110 " + tint[i % tint.length]}>
                <l.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold leading-tight text-stone-900">{l.label}{free && !l.external && isProPage(l.href) && <ProTag className="ml-1.5 align-middle" />}</span>
                <span className="mt-0.5 block text-xs leading-snug text-stone-600">{l.note}</span>
              </span>
              </>
              );
              const className = "slab slab-lift group flex h-full min-h-20 items-start gap-3 rounded-2xl bg-white p-3.5 hover:bg-stone-50";
              return l.external ? (
                <a href={l.href} target="_blank" rel="noopener noreferrer" className={className}>
                  {body}
                </a>
              ) : (
                <Link href={l.href} className={className}>
                  {body}
                </Link>
              );
            })()}
          </li>
        ))}
      </ul>
    </section>
  );
}

// Owner only: ID photos are deleted 3 months after move-out. Deletes any
// that are due, then says what goes within a week and what just went.
async function IdPhotoNotice() {
  const [{ t, lang }, supabase] = await Promise.all([getT(), createClient()]);
  const { soon, done } = await purgeDueDocuments(supabase);
  if (!soon.length && !done.length) return null;
  return (
    <section aria-labelledby="id-photos" className="slab rounded-2xl bg-white p-4 sm:p-5">
      <h2 id="id-photos" className="flex items-center gap-2 text-lg">
        <ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
        {t("Foto KTP penghuni lama", "Former tenants' ID photos")}
      </h2>
      <p className="mt-1 text-sm text-stone-600">
        {t(
          "Dihapus otomatis 3 bulan setelah penghuni keluar. Nama dan riwayat pembayaran tetap disimpan.",
          "Deleted automatically 3 months after a tenant moves out. Names and payment history are kept.",
        )}
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {soon.map((s) => (
          <li key={s.tenant_id} className="rounded-lg bg-gold-50 px-3 py-2 text-stone-800 ring-1 ring-gold-200">
            {t(
              `${s.tenant_name} (kamar ${s.room_code ?? "-"}): ${s.files} foto akan dihapus ${formatDate(s.purge_on, lang)}. Unduh dulu jika masih perlu.`,
              `${s.tenant_name} (room ${s.room_code ?? "-"}): ${s.files} photo${s.files === 1 ? "" : "s"} will be deleted on ${formatDate(s.purge_on, lang)}. Download them first if you still need them.`,
            )}
          </li>
        ))}
        {done.map((d, i) => (
          <li key={i} className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-900">
            {t(
              `${d.tenant_name} (kamar ${d.room_code ?? "-"}): ${d.files} foto sudah dihapus ${formatDate(d.purged_at.slice(0, 10), lang)}.`,
              `${d.tenant_name} (room ${d.room_code ?? "-"}): ${d.files} photo${d.files === 1 ? "" : "s"} deleted on ${formatDate(d.purged_at.slice(0, 10), lang)}.`,
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// Owner: reports tenants sent that nobody has started on yet.
async function ReportNotice() {
  const [{ t }, supabase] = await Promise.all([getT(), createClient()]);
  const { count } = await supabase.from("tasks").select("id", { count: "exact", head: true }).eq("source", "report").eq("status", "open");
  if (!count) return null;
  return (
    <Link href="/tugas" className="slab slab-lift flex items-center justify-between gap-4 rounded-2xl bg-white px-5 py-4 hover:bg-stone-50">
      <span>
        <span className="block font-semibold text-stone-900">{t(`${count} laporan penghuni belum dikerjakan`, `${count} tenant report${count === 1 ? "" : "s"} not started`)}</span>
        <span className="block text-sm text-stone-600">{t("Buka Tugas", "Open Tasks")}</span>
      </span>
    </Link>
  );
}
