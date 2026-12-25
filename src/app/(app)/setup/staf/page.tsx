import Link from "next/link";
import { EmptyState, Panel } from "@/components/ledger";
import { NeedsPlan } from "@/components/needs-plan";
import { NoAccessPage } from "@/components/no-access";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getT, titled } from "@/lib/i18n";
import { planHas } from "@/lib/plan";
import { signupOpen } from "@/lib/signup";
import { createClient } from "@/lib/supabase/server";
import { cancelInvite } from "./actions";
import { FinanceSwitch, InviteForm, RemoveStaff } from "./forms";

export const generateMetadata = () => titled("Staf", "Staff");

const jakartaDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));

// Who else may open this kos: staff accounts and invites still waiting.
export default async function StaffPage() {
  const user = await getCurrentUser();
  if (user.profile?.role !== "owner") return <NoAccessPage title={["Staf", "Staff"]} />;
  const supabase = await createClient();
  const [{ t, lang }, { data: people }, { data: invites }, { data: kos }] = await Promise.all([
    getT(),
    supabase.from("profiles").select("*").eq("role", "staff").order("full_name"),
    supabase.from("staff_invites").select("id, name, expires_at").order("created_at"),
    supabase.from("property_settings").select("property_name").maybeSingle(),
  ]);
  const staff = (people ?? []).filter((p) => p.active !== false);
  return (
    <div className="space-y-8">
      <PageHeader pic="safe" title={t("Staf", "Staff")} subtitle={t("Staf melihat kamar, penghuni, dan fasilitas. Anda yang memilih siapa boleh lihat keuangan. Foto KTP tetap hanya untuk pemilik.", "Staff see rooms, tenants and facilities. You choose who may see the money. KTP photos stay with owners only.")}>
        <Link href="/setup" className="key key-plain key-small inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold">{t("Kembali ke Kos Saya", "Back to My Kos")}</Link>
      </PageHeader>
      <Panel title={t("Staf sekarang", "Current staff")} id="staf">
        {staff.length + (invites?.length ?? 0) === 0 ? (
          <EmptyState small pic="person">{t("Belum ada staf.", "No staff yet.")}</EmptyState>
        ) : (
          <ul className="divide-y divide-stone-100">
            {staff.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
                <span className="min-w-0">
                  <span className="block font-medium text-stone-900">{p.full_name}</span>
                  <FinanceSwitch id={p.id} name={p.full_name} on={p.sees_finance === true} />
                </span>
                <RemoveStaff id={p.id} name={p.full_name} />
              </li>
            ))}
            {(invites ?? []).map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
                <span className="min-w-0">
                  <span className="block font-medium text-stone-900">{i.name}</span>
                  <span className="block text-sm text-stone-600">{t(`Menunggu bergabung, sampai ${formatDate(jakartaDay(i.expires_at), lang)}`, `Waiting to join, until ${formatDate(jakartaDay(i.expires_at), lang)}`)}</span>
                </span>
                <form action={cancelInvite}>
                  <input type="hidden" name="id" value={i.id} />
                  <button type="submit" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-stone-700 hover:bg-stone-100">{t("Batalkan undangan", "Cancel invite")}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {!planHas(user.plan, "pro") ? (
        <NeedsPlan what={["Akun staf", "Staff accounts"]} />
      ) : signupOpen() ? (
        <section aria-labelledby="undang" className="slab space-y-4 rounded-2xl bg-white p-5 sm:p-6">
          <h2 id="undang" className="text-lg">{t("Undang staf", "Invite staff")}</h2>
          <InviteForm kos={kos?.property_name ?? "Kozin"} />
        </section>
      ) : (
        <p className="slab rounded-2xl bg-white p-5 text-sm text-stone-700">{t("Undangan staf dibuka bersama pendaftaran.", "Staff invites open together with sign-up.")}</p>
      )}
    </div>
  );
}
