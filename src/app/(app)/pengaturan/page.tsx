import { getT } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Pengaturan · Aqlan Residence" };

// Runs inside the layout's <Suspense> + AccountGate, so the user is active here.
export default async function SettingsPage() {
  const [user, { t }] = await Promise.all([getCurrentUser(), getT()]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("property_settings")
    .select(
      "bank_name, bank_account_number, bank_account_holder, alert_emails, rate_single, rate_couple, booking_dp_amount, security_deposit_amount, guest_fee_per_night",
    )
    .maybeSingle();

  const canEdit = user.profile?.role === "owner";

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("Pengaturan", "Settings")}
        subtitle={
          canEdit
            ? t("Harga, rekening transfer dan email peringatan.", "Prices, the transfer account and alert emails.")
            : t("Hanya pemilik yang bisa mengubah pengaturan. Ini nilai yang berlaku sekarang.", "Only an owner can change settings. These are the current values.")
        }
      />
      <SettingsForm
        canEdit={canEdit}
        values={{
          bankName: data?.bank_name ?? "",
          bankAccountNumber: data?.bank_account_number ?? "",
          bankAccountHolder: data?.bank_account_holder ?? "",
          alertEmails: data?.alert_emails ?? [],
          rateSingle: data?.rate_single ?? 2100000,
          rateCouple: data?.rate_couple ?? 2400000,
          bookingDp: data?.booking_dp_amount ?? 700000,
          deposit: data?.security_deposit_amount ?? 500000,
          guestFee: data?.guest_fee_per_night ?? 70000,
        }}
      />
    </div>
  );
}
