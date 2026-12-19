import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Pengaturan · Aqlan Residence" };

// Runs inside the layout's <Suspense> + AccountGate, so the user is active here.
export default async function SettingsPage() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("property_settings")
    .select("bank_name, bank_account_number, bank_account_holder, alert_emails")
    .maybeSingle();

  const canEdit = user.profile?.role === "owner";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pengaturan</h1>
        {!canEdit && <p className="mt-1 text-sm text-stone-500">Hanya pemilik yang bisa mengubah.</p>}
      </div>
      <SettingsForm
        canEdit={canEdit}
        values={{
          bankName: data?.bank_name ?? "",
          bankAccountNumber: data?.bank_account_number ?? "",
          bankAccountHolder: data?.bank_account_holder ?? "",
          alertEmails: data?.alert_emails ?? [],
        }}
      />
    </div>
  );
}
