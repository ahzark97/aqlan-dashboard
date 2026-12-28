import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { planHas } from "@/lib/plan";

type Item = { done: boolean; label: string; hint: string; href: string; later?: boolean };

// Yellow "finish setup" card at the top of the dashboard. It stays until the
// owner has entered the bank account and alert emails. Bill amounts are a
// softer reminder: the owner will know them after the first month.
export async function SetupChecklist() {
  const supabase = await createClient();
  const { plan } = await getCurrentUser();
  const { t } = await getT();
  const [{ data: settings, error }, { count: billsMissingDueDay }] = await Promise.all([
    supabase
      .from("property_settings")
      .select("bank_name, bank_account_number, bank_account_holder, alert_emails, property_address, kos_types")
      .maybeSingle(),
    supabase
      .from("recurring_bills")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .or("due_day.is.null,and(frequency.eq.yearly,due_month.is.null)"),
  ]);

  if (error || !settings) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        <p className="font-semibold">{t("Database belum siap", "Database not ready")}</p>
        <p className="mt-1">
          {t("Tabel pengaturan tidak terbaca. Pastikan file migrasi di folder", "The settings table can't be read. Make sure the migration files in")}{" "}
          <code>supabase/migrations</code> {t("sudah dijalankan (lihat docs/SETUP.md).", "have been run (see docs/SETUP.md).")}
        </p>
      </div>
    );
  }

  const all: (Item | false)[] = [
    {
      done: Boolean(settings.property_address && (settings.kos_types ?? []).length > 0),
      label: t("Isi data kos", "Fill in the kos details"),
      hint: t("Nama, alamat, dan jenis kos (putri, putra, campur, atau pasutri).", "Name, address and kos type (women, men, mixed or married couples)."),
      href: "/setup",
    },
    {
      done: Boolean(settings.bank_name && settings.bank_account_number && settings.bank_account_holder),
      label: t("Isi rekening bank", "Enter the bank account"),
      hint: t("Dipakai di pesan pengingat dan konfirmasi WhatsApp.", "Used in WhatsApp reminders and confirmations."),
      href: "/setup?step=4",
    },
    planHas(plan, "pro") && {
      done: (settings.alert_emails ?? []).length > 0,
      label: t("Isi email untuk peringatan harian", "Enter emails for daily alerts"),
      hint: t("Siapa saja yang menerima daftar penghuni yang telat bayar.", "Who gets the list of tenants who are late."),
      href: "/pengaturan",
    },
    planHas(plan, "pro") && {
      done: (billsMissingDueDay ?? 0) === 0,
      label: t("Isi nominal & jatuh tempo biaya operasional bulanan", "Enter monthly bill amounts and due days"),
      hint: t("Setelah satu bulan berjalan: listrik, internet, air, gaji penjaga.", "After the first month: electricity, internet, water, caretaker's pay."),
      href: "/bill",
      later: true,
    },
  ];

  const open = all.filter((i): i is Item => i !== false && !i.done);
  if (open.length === 0) return null;
  const urgent = open.some((i) => !i.later);

  return (
    <section
      aria-labelledby="setup-title"
      className={
        "rounded-2xl border p-4 sm:p-5 " +
        (urgent ? "border-gold-200 bg-gold-50" : "border-stone-200 bg-white")
      }
    >
      <h2 id="setup-title" className="text-lg text-gold-700">
        {t("Lengkapi pengaturan", "Finish setting up")}
      </h2>
      <ul className="mt-3 space-y-2">
        {open.map((item) => (
          <li key={item.label}>
            <Link
              href={item.href}
              className="flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 ring-1 ring-gold-100 transition-colors hover:ring-gold-300"
            >
              <span>
                <span className="block text-sm font-medium text-stone-900">
                  {item.label}
                  {item.later && (
                    <span className="ml-2 rounded bg-stone-100 px-1.5 py-0.5 text-xs font-normal text-stone-500">
                      {t("nanti", "later")}
                    </span>
                  )}
                </span>
                <span className="block text-xs text-stone-500">{item.hint}</span>
              </span>
              <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-stone-400" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
