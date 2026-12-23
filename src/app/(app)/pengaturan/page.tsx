import { ServicesForm } from "./services-form";
import { SectionHighlight, SettingsSearch } from "./settings-search";
import { SERVICE_COLUMNS, type Service } from "@/lib/services";
import Link from "next/link";
import { formatWhatsapp } from "@/lib/phone";
import { NoAccessPage } from "@/components/no-access";
import { getT, titled } from "@/lib/i18n";
import { getCurrentUser, isOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { SAVE_SLOT, SettingsForm } from "./settings-form";
import { TestEmailButton } from "./test-email";
import { emailSetupMissing } from "@/lib/alerts";
import { formatDate } from "@/lib/format";
import { allowedOccupants, loadKosCard } from "@/lib/kos-profile";
import { todayJakarta } from "@/lib/invoices";
import { KosCard } from "../setup/kos-card";
import { loadDocRules } from "@/lib/doc-rules";
import { DocRulesForm } from "./doc-rules-form";
import { PrepayRulesForm, type PrepayRule } from "./prepay-rules-form";
import { PayoutForm } from "./payout-form";
import { TemplatesForm } from "./templates-form";
import { loadTemplates } from "@/lib/templates";
import { MonthlyFeesForm } from "./monthly-fees-form";
import { listPayouts } from "@/lib/payout";
import { NeedsPlan } from "@/components/needs-plan";
import { planHas } from "@/lib/plan";
import { LateFeeForm, type LateFeeRule } from "./late-fee-form";

export const generateMetadata = () => titled("Pengaturan", "Settings");

// Runs inside the layout's <Suspense> + AccountGate, so the user is active here.
const TABS = ["harga", "kos", "tim", "email"] as const;
type Tab = (typeof TABS)[number];
// Settings sections (settings-form ids) shown on each tab.
const SHOW: Record<Tab, string[]> = {
  harga: ["s-rent", "s-fees", "s-bank"],
  kos: [],
  tim: ["s-commission", "s-ac"],
  email: ["s-email"],
};

export default async function SettingsPage({ searchParams }: PageProps<"/pengaturan">) {
  const raw = (await searchParams).tab;
  const tab: Tab = TABS.includes(raw as Tab) ? (raw as Tab) : "harga";
  if (!(await isOwner())) return <NoAccessPage title={["Pengaturan", "Settings"]} />;
  const [user, { t, lang }] = await Promise.all([getCurrentUser(), getT()]);
  const supabase = await createClient();
  const canEdit = user.profile?.role === "owner";
  const prices = canEdit && tab === "harga";
  const skip = { data: null };
  // Everything at once: each extra wait is a trip to the database and back.
  const [
    { data: serviceRows },
    kos,
    { data },
    { data: payBill },
    docRules,
    { data: prepayRows },
    payouts,
    savedTemplates,
    { data: feeRows },
    { data: feeRoomRows },
    { data: roomRows },
  ] = await Promise.all([
    tab === "tim" ? supabase.from("services").select(SERVICE_COLUMNS).order("sort").order("created_at") : skip,
    canEdit ? loadKosCard(supabase) : null,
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
    canEdit && tab === "email" ? loadTemplates(supabase) : {},
    prices ? supabase.from("monthly_fees").select("id, name, amount, all_rooms, active").order("sort_order").order("created_at") : skip,
    prices ? supabase.from("monthly_fee_rooms").select("fee_id, room_id") : skip,
    prices ? supabase.from("rooms").select("id, code").order("code") : skip,
  ]);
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
  const types = (data?.kos_types ?? []) as string[];
  const couplesAllowed = types.length === 0 || types.includes("pasutri");

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("Pengaturan", "Settings")}
        subtitle={
          canEdit
            ? t("Pilih bagian yang mau diubah.", "Pick the part you want to change.")
            : t("Hanya pemilik yang bisa mengubah pengaturan. Ini nilai yang berlaku sekarang.", "Only an owner can change settings. These are the current values.")
        }
      />
      <SectionHighlight />
      {canEdit && <SettingsSearch />}
      <nav aria-label={t("Bagian pengaturan", "Settings parts")} className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {(
          [
            ["harga", t("Harga & tagihan", "Prices & bills")],
            ["kos", t("Kos & dokumen", "Kos & documents")],
            ["tim", t("Penjaga & servis", "Caretaker & service")],
            ["email", t("Pesan & email", "Messages & email")],
          ] as [Tab, string][]
        ).map(([k, label]) => (
          <Link
            key={k}
            href={k === "harga" ? "/pengaturan" : `/pengaturan?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className={
              "inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold ring-1 " +
              (tab === k ? "bg-brand text-cream ring-brand" : "bg-white text-stone-700 ring-stone-200 hover:ring-stone-300")
            }
          >
            {label}
          </Link>
        ))}
        {canEdit && (
          <Link href="/langganan" className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-white px-4 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 hover:ring-stone-300">
            {t("Langganan", "Subscription")}
          </Link>
        )}
      </nav>
      {tab === "kos" && canEdit && kos && (
        <section id="data-kos" className="grid scroll-mt-6 items-start gap-4 lg:grid-cols-[22rem_1fr]">
          <KosCard data={kos} lang={lang} today={todayJakarta()} />
          <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="text-base">{t("Data kos", "Kos details")}</h2>
            <p className="text-sm text-stone-600">
              {t(
                "Nama, kategori, siapa yang boleh menyewa, alamat, titik peta, tanggal buka dan logo.",
                "Name, category, who can rent, address, map pin, opening date and logo.",
              )}
            </p>
            <Link href="/setup" className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover">
              {t("Ubah data kos", "Edit kos details")}
            </Link>
          </div>
        </section>
      )}
      {tab === "tim" && canEdit && <ServicesForm services={services} />}
      {tab === "kos" && docRules && <DocRulesForm rules={docRules} couplesAllowed={couplesAllowed} />}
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
          rateSingle: data?.rate_single ?? null,
          rateCouple: data?.rate_couple ?? null,
          ratePutra: data?.rate_putra ?? null,
          occupants: allowedOccupants(types),
          bookingDp: data?.booking_dp_amount ?? null,
          deposit: data?.security_deposit_amount ?? null,
          guestFee: data?.guest_fee_per_night ?? null,
          commission: data?.agent_commission_amount ?? null,
          agentName: data?.agent_name ?? "",
          caretakerName: data?.caretaker_name ?? "",
          caretakerPhone: data?.caretaker_phone ? formatWhatsapp(data.caretaker_phone) : "",
          caretakerPay: payBill?.default_amount ?? null,
          caretakerPayDay: payBill?.due_day ?? null,
        }}
      />}
      {tab === "email" && canEdit && <TemplatesForm saved={savedTemplates} />}
      {/* Prices & bills, in the order money happens: rent, fees and bank
          (above), other ways to pay, then discounts, late fees and monthly fees. */}
      {tab === "harga" && canEdit && (
        <PayoutForm
          payouts={payouts}
          mainLine={data?.bank_name && data?.bank_account_number ? `${data.bank_name} ${data.bank_account_number}${data.bank_account_holder ? ` a.n. ${data.bank_account_holder}` : ""}` : null}
        />
      )}
      {tab === "harga" && canEdit && <PrepayRulesForm rules={prepayRules} />}
      {tab === "harga" && lateFee && (planHas(user.plan, "basic") ? <LateFeeForm rule={lateFee} /> : <NeedsPlan what={["Denda telat", "Late fees"]} />)}
      {tab === "harga" && canEdit && <MonthlyFeesForm fees={monthlyFees} rooms={(roomRows ?? []) as { id: string; code: string }[]} />}
      {SHOW[tab].length > 0 && canEdit && (
        <div id={SAVE_SLOT} className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 md:bottom-4" />
      )}
    </div>
  );
}

// Owner only: is the daily email set up, and when did it last go out.
async function EmailStatus() {
  if (!planHas((await getCurrentUser()).plan, "pro")) return <NeedsPlan what={["Email harian", "Daily emails"]} plan="Pro" />;
  const [{ t, lang }, supabase] = await Promise.all([getT(), createClient()]);
  const { data: last } = await supabase
    .from("alert_log")
    .select("day, sent_at, recipients, items")
    .not("sent_at", "is", null)
    .order("day", { ascending: false })
    .limit(1)
    .maybeSingle();
  const missing = emailSetupMissing();
  return (
    <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
      <div>
        <h2 className="text-base">{t("Email harian", "Daily email")}</h2>
        <p className="mt-1 text-xs text-stone-600">
          {t("Dikirim lewat Resend sekali sehari, di jam yang Anda pilih.", "Sent through Resend once a day, at the hour you pick.")}
        </p>
      </div>
      <div className="space-y-3 text-sm">
        {missing.length > 0 ? (
          <p className="rounded-xl bg-gold-50 px-4 py-3 text-stone-800 ring-1 ring-gold-200">
            {t("Belum aktif. Isi di pengaturan server (env):", "Not active yet. Set these in the server environment (env):")}{" "}
            <code className="font-semibold">{missing.join(", ")}</code>
          </p>
        ) : (
          <p className="text-emerald-800">{t("Siap mengirim.", "Ready to send.")}</p>
        )}
        <p className="text-stone-600">
          {last?.sent_at
            ? t(
                `Terakhir terkirim ${formatDate(last.day, lang)} ke ${last.recipients} alamat (${last.items} item).`,
                `Last sent ${formatDate(last.day, lang)} to ${last.recipients} address${last.recipients === 1 ? "" : "es"} (${last.items} item${last.items === 1 ? "" : "s"}).`,
              )
            : t("Belum pernah terkirim.", "Not sent yet.")}
        </p>
        <TestEmailButton ready={!missing.includes("RESEND_API_KEY")} />
      </div>
    </section>
  );
}
