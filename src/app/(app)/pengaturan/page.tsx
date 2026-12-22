import Link from "next/link";
import { formatWhatsapp } from "@/lib/phone";
import { NoAccessPage } from "@/components/no-access";
import { getT, titled } from "@/lib/i18n";
import { getCurrentUser, isOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { SettingsForm } from "./settings-form";
import { TestEmailButton } from "./test-email";
import { emailSetupMissing } from "@/lib/alerts";
import { formatDate } from "@/lib/format";
import { loadKosCard } from "@/lib/kos-profile";
import { todayJakarta } from "@/lib/invoices";
import { KosCard } from "../setup/kos-card";
import { loadDocRules } from "@/lib/doc-rules";
import { DocRulesForm } from "./doc-rules-form";
import { PrepayRulesForm, type PrepayRule } from "./prepay-rules-form";
import { LateFeeForm, type LateFeeRule } from "./late-fee-form";

export const generateMetadata = () => titled("Pengaturan", "Settings");

// Runs inside the layout's <Suspense> + AccountGate, so the user is active here.
export default async function SettingsPage() {
  if (!(await isOwner())) return <NoAccessPage title={["Pengaturan", "Settings"]} />;
  const [user, { t, lang }] = await Promise.all([getCurrentUser(), getT()]);
  const supabase = await createClient();
  const kos = user.profile?.role === "owner" ? await loadKosCard(supabase) : null;
  const { data } = await supabase
    .from("property_settings")
    .select(
      "property_name, ac_service_months, ac_technician_name, ac_technician_phone, bank_name, bank_account_number, bank_account_holder, alert_emails, rate_single, rate_couple, booking_dp_amount, security_deposit_amount, guest_fee_per_night, agent_commission_amount, agent_name, caretaker_name, caretaker_phone",
    )
    .maybeSingle();
  // The caretaker's pay is the monthly "gaji penjaga" bill, edited from here too.
  const { data: payBill } = await supabase
    .from("recurring_bills")
    .select("default_amount, due_day")
    .eq("category", "gaji_penjaga")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  const canEdit = user.profile?.role === "owner";
  const docRules = canEdit ? await loadDocRules(supabase) : null;
  const { data: prepayRows } = canEdit ? await supabase.from("prepay_rules").select("months, kind, value") : { data: null };
  const prepayRules: PrepayRule[] = (prepayRows ?? []).map((r) => ({ months: Number(r.months), kind: r.kind as PrepayRule["kind"], value: Number(r.value) }));
  const { data: fee } = canEdit
    ? await supabase.from("property_settings").select("late_fee_kind, late_fee_amount, late_fee_cap, late_fee_since, overdue_grace_days, evict_warn_days").maybeSingle()
    : { data: null };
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
  const { data: kosTypes } = await supabase.from("property_settings").select("kos_types").maybeSingle();
  const types = (kosTypes?.kos_types ?? []) as string[];
  const couplesAllowed = types.length === 0 || types.includes("pasutri");

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("Pengaturan", "Settings")}
        subtitle={
          canEdit
            ? t("Harga, rekening transfer dan email peringatan.", "Prices, the transfer account and alert emails.")
            : t("Hanya pemilik yang bisa mengubah pengaturan. Ini nilai yang berlaku sekarang.", "Only an owner can change settings. These are the current values.")
        }
      />
      {canEdit && kos && (
        <section className="grid items-start gap-4 lg:grid-cols-[22rem_1fr]">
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
      {docRules && <DocRulesForm rules={docRules} couplesAllowed={couplesAllowed} />}
      {canEdit && <PrepayRulesForm rules={prepayRules} />}
      {lateFee && <LateFeeForm rule={lateFee} />}
      <SettingsForm
        canEdit={canEdit}
        extra={canEdit ? <EmailStatus /> : null}
        values={{
          propertyName: data?.property_name ?? "",
          acMonths: data?.ac_service_months ?? 6,
          acTechName: data?.ac_technician_name ?? "",
          acTechPhone: data?.ac_technician_phone ? formatWhatsapp(data.ac_technician_phone) : "",
          bankName: data?.bank_name ?? "",
          bankAccountNumber: data?.bank_account_number ?? "",
          bankAccountHolder: data?.bank_account_holder ?? "",
          alertEmails: data?.alert_emails ?? [],
          rateSingle: data?.rate_single ?? 2100000,
          rateCouple: data?.rate_couple ?? 2400000,
          bookingDp: data?.booking_dp_amount ?? 700000,
          deposit: data?.security_deposit_amount ?? 500000,
          guestFee: data?.guest_fee_per_night ?? 50000,
          commission: data?.agent_commission_amount ?? 500000,
          agentName: data?.agent_name ?? "",
          caretakerName: data?.caretaker_name ?? "",
          caretakerPhone: data?.caretaker_phone ? formatWhatsapp(data.caretaker_phone) : "",
          caretakerPay: payBill?.default_amount ?? null,
          caretakerPayDay: payBill?.due_day ?? null,
        }}
      />
    </div>
  );
}

// Owner only: is the daily email set up, and when did it last go out.
async function EmailStatus() {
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
          {t("Dikirim lewat Resend setiap pagi jam 07.00 WIB.", "Sent through Resend every morning at 07:00 WIB.")}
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
