import Link from "next/link";
import { EmptyState, Panel } from "@/components/ledger";
import { NeedsPlan } from "@/components/needs-plan";
import { NoAccessPage } from "@/components/no-access";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getT, titled } from "@/lib/i18n";
import { planHas, staffLimit } from "@/lib/plan";
import { setupFinished } from "@/lib/kos-profile";
import { createClient } from "@/lib/supabase/server";
import { KosTabs } from "../kos-tabs";
import type { StaffRole } from "@/lib/auth";
import { roleName } from "@/lib/staff-roles";
import { DoneWaiting, FinanceSwitch, InviteActions, InviteForm, RemoveStaff, RoleSelect } from "./forms";
import { StaffLog } from "./log";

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
    supabase.from("staff_invites").select("id, name, expires_at, sees_finance, staff_role").order("created_at"),
    supabase.from("property_settings").select("property_name, property_address, kos_types, rate_single, rate_putra, rate_couple, bank_name, bank_account_number, bank_account_holder").maybeSingle(),
  ]);
  const staff = (people ?? []).filter((p) => p.active !== false);
  const kosName = kos?.property_name ?? "Kozin";
  const finished = setupFinished(kos);
  const now = new Date().toISOString();
  // Invites still waiting take a place too; expired ones don't.
  const limit = staffLimit(user.plan);
  const used = staff.length + (invites ?? []).filter((i) => i.expires_at >= now).length;
  return (
    <div className="space-y-8">
      <PageHeader pic="safe" title={t("Staf", "Staff")} subtitle={t("Pilih peran tiap orang: cleaner, caretaker, atau admin. Harga, rekening, dan foto KTP tetap hanya untuk pemilik.", "Choose each person's role: cleaner, caretaker or admin. Prices, the bank account and ID photos stay with the owner.")}>
        {!finished && <Link href="/setup" className="key key-plain key-small inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold">{t("Kembali ke Data Kos", "Back to Kos Details")}</Link>}
      </PageHeader>
      {finished && <KosTabs t={t} on="staf" />}
      <Panel title={t("Staf sekarang", "Current staff")} id="staf" action={limit ? <span className="text-sm text-stone-600">{t(`${used} dari ${limit} staf`, `${used} of ${limit} staff`)}</span> : undefined}>
        {staff.length + (invites?.length ?? 0) === 0 ? (
          <EmptyState small pic="person">{t("Belum ada staf.", "No staff yet.")}</EmptyState>
        ) : (
          <ul className="divide-y divide-stone-100">
            {staff.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
                <span className="min-w-0">
                  <span className="block font-medium text-stone-900">{p.full_name}</span>
                  {p.staff_role !== "cleaner" && <FinanceSwitch id={p.id} name={p.full_name} on={p.sees_finance === true} admin={p.staff_role === "admin"} />}
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <RoleSelect id={p.id} name={p.full_name} role={(p.staff_role ?? "caretaker") as StaffRole} />
                  <RemoveStaff id={p.id} name={p.full_name} />
                </span>
              </li>
            ))}
            {(invites ?? []).map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
                <span className="min-w-0">
                  <span className="block font-medium text-stone-900">{i.name}</span>
                  <span className="block text-sm text-stone-600">{i.expires_at >= now ? t(`Menunggu bergabung, sampai ${formatDate(jakartaDay(i.expires_at), lang)}`, `Waiting to join, until ${formatDate(jakartaDay(i.expires_at), lang)}`) : t("Undangan sudah kedaluwarsa", "This invite has expired")}</span>
                  <span className="block text-sm text-stone-600">{t(...roleName(i.staff_role))}{i.sees_finance ? ", " + t("boleh lihat keuangan", "can see the money") : ""}</span>
                </span>
                <InviteActions id={i.id} name={i.name} kos={kosName} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {!planHas(user.plan, "pro") ? (
        <NeedsPlan what={["Akun staf", "Staff accounts"]} about={["Penjaga masuk dengan akunnya sendiri, dan Anda pilih siapa yang boleh melihat uang.", "Your caretaker signs in with their own account, and you choose who sees the money."]} />
      ) : (
        <section aria-labelledby="undang" className="slab space-y-4 rounded-2xl bg-white p-5 sm:p-6">
          <h2 id="undang" className="text-lg">{t("Undang staf", "Invite staff")}</h2>
          {limit && used >= limit ? (
            <p className="text-sm text-stone-700">{t(`Semua ${limit} tempat staf sudah terpakai. Hentikan akses seseorang atau batalkan undangan dulu.`, `All ${limit} staff places are taken. Stop someone's access or cancel an invite first.`)}</p>
          ) : (
            <InviteForm kos={kosName} />
          )}
        </section>
      )}
      <StaffLog />
      {user.plan?.waiting && finished && <DoneWaiting />}
    </div>
  );
}
