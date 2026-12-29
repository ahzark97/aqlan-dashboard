import { loadDayRates } from "@/lib/relative-stays";
import { defaultTerm, isHouse, renewDays } from "@/lib/house";
import { ServicesForm } from "./services-form";
import { SettingsSearch } from "./settings-search";
import { SERVICE_COLUMNS, type Service } from "@/lib/services";
import type { ReactNode } from "react";
import Link from "next/link";
import { Building2, ChevronRight, DatabaseBackup, FileUp, Presentation, Signature, UserPlus, type LucideIcon } from "lucide-react";
import { formatWhatsapp } from "@/lib/phone";
import { NoAccessPage } from "@/components/no-access";
import { getT } from "@/lib/i18n";
import { getCurrentUser, isOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TabBar } from "@/components/tab-bar";
import { PageHeader } from "@/components/page-header";
import { SAVE_SLOT, SettingsForm } from "./settings-form";
import { TestEmailButton } from "./test-email";
import { emailSetupMissing } from "@/lib/alerts";
import { SITE } from "@/lib/site";
import { formatDate } from "@/lib/format";
import { allowedOccupants } from "@/lib/kos-profile";
import { loadDocRules } from "@/lib/doc-rules";
import { DocRulesForm } from "./doc-rules-form";
import { PrepayRulesForm, type PrepayRule } from "./prepay-rules-form";
import { PayoutForm } from "./payout-form";
import { MonthlyFeesForm } from "./monthly-fees-form";
import { stampRule } from "@/lib/contract";
import { ContractForm } from "./contract-form";
import { bodyText, rulesText } from "@/lib/contract";
import { ParkingForm } from "./parking-form";
import { loadParking } from "@/lib/vehicles";
import { listPayouts } from "@/lib/payout";
import { NeedsPlan } from "@/components/needs-plan";
import { planHas } from "@/lib/plan";
import { loadDayRent } from "@/lib/day-rent";
import { JobPeopleForm, type TeamMember } from "./job-people-form";
import { readJobPeople } from "@/lib/tasks";
import { LateFeeForm, type LateFeeRule } from "./late-fee-form";

// Pengaturan, one part at a time; "email" is the page Pesan & email (/pesan).
// Runs inside the layout's <Suspense> + AccountGate, so the user is active here.
export const TABS = ["harga", "kos", "tim", "email"] as const;
export type Tab = (typeof TABS)[number];
// Settings sections (settings-form ids) shown on each tab.
const SHOW: Record<Tab, string[]> = {
  harga: ["s-rent", "s-fees", "s-bank"],
  kos: [],
  tim: ["s-commission", "s-ac"],
  email: ["s-email"],
};

// A way to something that is changed on another page.
function LinkRow({ href, Icon, title, note }: { href: string; Icon: LucideIcon; title: string; note: string }) {
  return (
    <Link href={href} className="slab flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 py-3 hover:bg-stone-50 sm:px-5">
      <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cat-net text-cat-net-ink">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-stone-600">{note}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" aria-hidden="true" />
    </Link>
  );
}

// The same, small: several share a row and always fill it.
function LinkTile({ href, Icon, title, note }: { href: string; Icon: LucideIcon; title: string; note: string }) {
  return (
    <Link href={href} className="slab flex min-h-16 grow basis-36 items-center gap-2.5 rounded-2xl bg-white p-3 hover:bg-stone-50 sm:basis-[10.5rem] sm:items-start">
      <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cat-net text-cat-net-ink">
        <Icon className="h-4.5 w-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-tight">{title}</span>
        <span className="mt-1 hidden text-xs leading-snug text-stone-600 sm:block">{note}</span>
      </span>
    </Link>
  );
}

export async function SettingsParts({ tab, children }: { tab: Tab; children?: ReactNode }) {
  const mail = tab === "email";
  if (!(await isOwner())) return <NoAccessPage title={mail ? ["Pesan & email", "Messages & email"] : ["Pengaturan", "Settings"]} />;
  const [user, { t }] = await Promise.all([getCurrentUser(), getT()]);
  const supabase = await createClient();
  const canEdit = user.profile?.role === "owner";
  const prices = canEdit && tab === "harga";
  const skip = { data: null };
  // Everything at once: each extra wait is a trip to the database and back.
  const [
    { data: serviceRows },
    { data },
    { data: payBill },
    docRules,
    { data: prepayRows },
    payouts,
    { data: feeRows },
    { data: feeRoomRows },
    { data: roomRows },
    { data: emailRow },
    parking,
    { data: vehicleRows },
    { data: contractText },
    { data: stampRow },
    dayRates,
    { data: recapRow },
    dayRent,
    { data: jobRows, error: noJobs },
    { data: teamRows },
  ] = await Promise.all([
    tab === "tim" || prices ? supabase.from("services").select(SERVICE_COLUMNS).order("sort").order("created_at") : skip,
    supabase
      .from("property_settings")
      .select(
        "property_name, alert_hour, ac_service_months, ac_technician_name, ac_technician_phone, bank_name, bank_account_number, bank_account_holder, alert_emails, rate_single, rate_couple, rate_putra, booking_dp_amount, security_deposit_amount, guest_fee_per_night, agent_commission_amount, agent_name, caretaker_name, caretaker_phone, kos_types, late_fee_kind, late_fee_amount, late_fee_cap, late_fee_since, overdue_grace_days, evict_warn_days",
      )
      .maybeSingle(),
    // The caretaker's pay is the monthly "gaji penjaga" bill, edited from here too.
    supabase.from("recurring_bills").select("default_amount, due_day").eq("category", "gaji_penjaga").eq("is_active", true).limit(1).maybeSingle(),
    canEdit ? loadDocRules(supabase) : null,
    canEdit ? supabase.from("prepay_rules").select("months, kind, value") : skip,
    prices ? listPayouts(supabase) : [],
    prices ? supabase.from("monthly_fees").select("id, name, amount, all_rooms, active").order("sort_order").order("created_at") : skip,
    prices ? supabase.from("monthly_fee_rooms").select("fee_id, room_id") : skip,
    prices ? supabase.from("rooms").select("id, code").order("code") : skip,
    // Asked for apart: until 0063 is in the database this one just fails and
    // the switches aren't shown.
    tab === "email" ? supabase.from("property_settings").select("email_off").maybeSingle() : skip,
    // null until 0065 is in the database: the section isn't shown then.
    prices ? loadParking(supabase) : null,
    prices ? supabase.from("tenant_vehicles").select("type_id, tenant:tenants!inner(tenancies!inner(status))").eq("tenant.tenancies.status", "active") : skip,
    // No row until 0066 is in the database.
    canEdit && tab === "kos" ? supabase.from("property_settings").select("contract_body, house_rules").maybeSingle() : skip,
    // Asked for apart: until 0067 is in the database the choice isn't shown.
    canEdit && tab === "kos" ? supabase.from("property_settings").select("contract_stamp").maybeSingle() : skip,
    prices ? loadDayRates(supabase) : null,
    // No row until 0079 is in the database: the evening recap isn't shown then.
    mail ? supabase.from("property_settings").select("recap_hour").maybeSingle() : skip,
    // Null until 0095 is in the database; a kontrakan isn't let by the day.
    prices && user.plan?.category !== "kontrakan" ? loadDayRent(supabase) : null,
    // An error until 0096 is in the database: the card isn't shown then.
    canEdit && tab === "tim" ? supabase.rpc("job_people") : { data: null, error: null },
    canEdit && tab === "tim" ? supabase.from("profiles").select("id, full_name, role, staff_role").eq("active", true).order("role").order("full_name") : skip,
  ]);
  const team = ((teamRows ?? []) as { id: string; full_name: string; role: string; staff_role: TeamMember["role"] }[]).map((p): TeamMember => ({ id: p.id, name: p.full_name, me: p.id === user.id, role: p.role === "owner" ? "owner" : p.staff_role }));
  const parked: Record<string, number> = {};
  for (const v of (vehicleRows ?? []) as { type_id: string | null }[]) if (v.type_id) parked[v.type_id] = (parked[v.type_id] ?? 0) + 1;
  const services = (serviceRows ?? []) as Service[];
  const monthlyFees = (feeRows ?? []).map((f) => ({
    id: f.id as string,
    name: f.name as string,
    amount: Number(f.amount),
    allRooms: Boolean(f.all_rooms),
    active: Boolean(f.active),
    rooms: (feeRoomRows ?? []).filter((x) => x.fee_id === f.id).map((x) => x.room_id as string),
  }));
  const prepayRules: PrepayRule[] = (prepayRows ?? []).map((r) => ({ months: Number(r.months), kind: r.kind as PrepayRule["kind"], value: Number(r.value) }));
  const fee = canEdit ? data : null;
  const lateFee: LateFeeRule | null = fee
    ? {
        kind: fee.late_fee_kind as LateFeeRule["kind"],
        amount: Number(fee.late_fee_amount),
        cap: fee.late_fee_cap == null ? null : Number(fee.late_fee_cap),
        since: fee.late_fee_since,
        grace: Number(fee.overdue_grace_days ?? 3),
        warn: Number(fee.evict_warn_days ?? 7),
      }
    : null;
  const house = await isHouse();
  const recapHour = (recapRow?.recap_hour as number | undefined) ?? null;
  const types = (data?.kos_types ?? []) as string[];
  const couplesAllowed = types.length === 0 || types.includes("pasutri");

  return (
    <div className="space-y-5">
      <PageHeader pic={mail ? "mail" : "gear"}
        title={mail ? t("Pesan & email", "Messages & email") : t("Pengaturan", "Settings")}
        subtitle={
          mail
            ? t("Pesan WhatsApp siap kirim, dan email untuk Anda.", "WhatsApp messages ready to send, and the emails you get.")
            : canEdit
            ? t("Harga, dokumen, dan aturan. Kamar dan staf ada di Data Kos.", "Prices, documents and rules. Rooms and staff are in Kos Details.")
            : t("Hanya pemilik yang bisa mengubah pengaturan. Ini nilai yang berlaku sekarang.", "Only an owner can change settings. These are the current values.")
        }
      >
        {canEdit && !mail && <SettingsSearch />}
      </PageHeader>
      {children}
      {!mail && <TabBar
        label={t("Bagian pengaturan", "Settings parts")}
        tabs={[
          { href: "/pengaturan", label: t("Harga & tagihan", "Prices & bills"), short: t("Harga", "Prices"), on: tab === "harga" },
          { href: "/pengaturan?tab=kos", label: t("Dokumen & alat", "Documents & tools"), short: t("Dokumen", "Docs"), on: tab === "kos" },
          { href: "/pengaturan?tab=tim", label: t("Staf & servis", "Staff & service"), short: t("Staf", "Staff"), on: tab === "tim" },
          ...(canEdit ? [{ href: "/langganan", label: t("Langganan", "Subscription"), short: t("Paket", "Plan") }] : []),
        ]}
      />}
      {tab === "tim" && canEdit && (
        <LinkRow href="/setup/staf" Icon={UserPlus} title={t("Akun staf", "Staff accounts")} note={t("Undang staf dan atur siapa yang bisa melihat uang.", "Invite staff and choose who sees the money.")} />
      )}
      {tab === "kos" && canEdit && (
        <div className="flex flex-wrap gap-2 sm:gap-3">
          <LinkTile href="/setup" Icon={Building2} title={t("Data kos dan kamar", "Kos details and rooms")} note={t("Nama, alamat, logo, kamar.", "Name, address, logo, rooms.")} />
          <LinkTile href="/alat" Icon={Presentation} title={t("Poster, alat & panduan", "Posters, tools & guides")} note={t("Siap cetak, kalkulator untung, contoh kontrak.", "Ready to print, a profit calculator, a sample contract.")} />
          <LinkTile href="/akun/tanda-tangan" Icon={Signature} title={t("Tanda tangan", "Signature")} note={t("Untuk kwitansi dan kontrak.", "For receipts and contracts.")} />
          <LinkTile href="/pengaturan/impor" Icon={FileUp} title={t("Impor data", "Import data")} note={t("Dari Excel atau Google Sheets.", "From Excel or Google Sheets.")} />
          <LinkTile href="/pengaturan/backup" Icon={DatabaseBackup} title={t("Backup data", "Data backup")} note={t("Semua data dan foto dalam satu ZIP.", "All data and photos in one ZIP.")} />
        </div>
      )}
      {tab === "tim" && canEdit && !noJobs && (!planHas(user.plan, "pro") ? <NeedsPlan what={["Tugas dibagi otomatis", "Tasks shared out automatically"]} about={["Kebersihan, keuangan, dan perbaikan langsung ke orangnya.", "Cleaning, finance and repairs go straight to the right person."]} /> : team.length > 1 && <JobPeopleForm saved={readJobPeople(jobRows)} team={team} />)}
      {tab === "tim" && canEdit && <ServicesForm kind="upkeep" services={services} />}
      {tab === "kos" && docRules && <DocRulesForm rules={docRules} couplesAllowed={couplesAllowed && !house} house={house} />}
      {contractText && (planHas(user.plan, "pro") ? <ContractForm body={bodyText(contractText.contract_body, house)} rules={rulesText(contractText.house_rules, house)} stamp={stampRule(stampRow?.contract_stamp)} /> : <NeedsPlan what={["Kontrak digital", "Digital contract"]} about={["Penghuni membaca dan menandatangani kontrak Anda di HP-nya, tanpa akun.", "Tenants read and sign your contract on their phone, no account needed."]} />)}
      {SHOW[tab].length > 0 && <SettingsForm
        canEdit={canEdit}
        show={SHOW[tab]}
        extra={canEdit && tab === "email" ? <EmailStatus /> : null}
        values={{
          propertyName: data?.property_name ?? "",
          acMonths: data?.ac_service_months ?? 6,
          acTechName: data?.ac_technician_name ?? "",
          acTechPhone: data?.ac_technician_phone ? formatWhatsapp(data.ac_technician_phone) : "",
          bankName: data?.bank_name ?? "",
          bankAccountNumber: data?.bank_account_number ?? "",
          bankAccountHolder: data?.bank_account_holder ?? "",
          alertEmails: data?.alert_emails ?? [],
          alertHour: Number(data?.alert_hour ?? 7),
          emailOff: (emailRow?.email_off as string[] | undefined) ?? null,
          recapHour,
          rateSingle: data?.rate_single ?? null,
          rateCouple: data?.rate_couple ?? null,
          ratePutra: data?.rate_putra ?? null,
          occupants: allowedOccupants(types, house),
          rentMonths: house ? await defaultTerm() : null,
          renewDays: house ? await renewDays() : null,
          bookingDp: data?.booking_dp_amount ?? null,
          deposit: data?.security_deposit_amount ?? null,
          guestFee: data?.guest_fee_per_night ?? null,
          dayRates,
          dayRent: dayRent && { ...dayRent, pro: planHas(user.plan, "pro") },
          commission: data?.agent_commission_amount ?? null,
          agentName: data?.agent_name ?? "",
          caretakerName: data?.caretaker_name ?? "",
          caretakerPhone: data?.caretaker_phone ? formatWhatsapp(data.caretaker_phone) : "",
          caretakerPay: payBill?.default_amount ?? null,
          caretakerPayDay: payBill?.due_day ?? null,
        }}
      />}
      {/* Prices & bills, in the order money happens: rent, fees and bank
          (above), other ways to pay, then discounts, late fees and monthly fees. */}
      {tab === "harga" && canEdit && (
        <PayoutForm
          payouts={payouts}
          mainLine={data?.bank_name && data?.bank_account_number ? `${data.bank_name} ${data.bank_account_number}${data.bank_account_holder ? ` a.n. ${data.bank_account_holder}` : ""}` : null}
        />
      )}
      {tab === "harga" && canEdit && <PrepayRulesForm rules={prepayRules} house={house} />}
      {tab === "harga" && lateFee && (planHas(user.plan, "pro") ? <LateFeeForm rule={lateFee} /> : <NeedsPlan what={["Denda telat", "Late fees"]} about={["Denda mengikuti aturan Anda dan ditagih sekali ketuk.", "Fees follow your own rule and are charged in one tap."]} />)}
      {/* What tenants pay on top of rent: every month, and per use. */}
      {tab === "harga" && canEdit && (
        <div className="grid gap-4 lg:grid-cols-2 *:min-w-0">
          <MonthlyFeesForm fees={monthlyFees} rooms={(roomRows ?? []) as { id: string; code: string }[]} />
          <ServicesForm kind="tenant" services={services} />
        </div>
      )}
      {tab === "harga" && parking && <ParkingForm parking={parking} used={parked} />}
      {SHOW[tab].length > 0 && canEdit && (
        <div id={SAVE_SLOT} className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-10 md:bottom-4" />
      )}
    </div>
  );
}

// Owner only: is the daily email set up, and when did it last go out.
async function EmailStatus() {
  if (!planHas((await getCurrentUser()).plan, "pro")) return <NeedsPlan what={["Email harian", "Daily emails"]} about={["Email pagi berisi yang harus diurus, rekap malam berisi yang terjadi hari itu. Dikirim mulai paket Pro.", "A morning email with what needs doing, an evening recap of what happened. Sent from Pro up."]} />;
  const [{ t, lang }, supabase] = await Promise.all([getT(), createClient()]);
  const { data: last } = await supabase
    .from("alert_log")
    .select("day, sent_at, recipients, items")
    .not("sent_at", "is", null)
    .order("day", { ascending: false })
    .limit(1)
    .maybeSingle();
  const missing = emailSetupMissing();
  // The names are for whoever runs the server, not for kos owners.
  if (missing.length) console.warn("daily email: not set on this server:", missing.join(", "));
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-stone-200 pt-3 text-sm">
      {missing.length > 0 ? (
        <p className="min-w-0 flex-1 text-gold-700">
          {t("Pengiriman email belum aktif. Hubungi Kozin:", "Sending emails isn't active yet. Contact Kozin:")}{" "}
          <a href={`mailto:${SITE.email}`} className="font-semibold underline">{SITE.email}</a>
        </p>
      ) : (
        <p className="min-w-0 flex-1 text-stone-600">
          {last?.sent_at
            ? t(`Email pagi terakhir: ${formatDate(last.day, lang)}, ke ${last.recipients} alamat.`, `Last morning email: ${formatDate(last.day, lang)}, to ${last.recipients} address${last.recipients === 1 ? "" : "es"}.`)
            : t("Siap mengirim, belum pernah terkirim.", "Ready, nothing sent yet.")}
        </p>
      )}
      <TestEmailButton ready={!missing.includes("RESEND_API_KEY")} />
    </div>
  );
}
