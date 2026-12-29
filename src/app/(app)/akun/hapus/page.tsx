import { BackLink } from "@/components/back-link";
import { NoAccessPage } from "@/components/no-access";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getT, titled } from "@/lib/i18n";
import { planHas } from "@/lib/plan";
import { SITE } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { BackupButton } from "../../pengaturan/backup/backup-button";
import { CancelClose, CloseSteps, type Facts } from "./steps";

export const generateMetadata = () => titled("Hapus akun", "Delete account");

export default async function ClosePage() {
  const user = await getCurrentUser();
  if (user.profile?.role !== "owner") return <NoAccessPage title={["Hapus akun", "Delete account"]} />;
  const [{ t, lang }, { data }] = await Promise.all([getT(), (await createClient()).rpc("close_facts")]);
  const f = data as Facts | null;
  const on = f?.closing_on ? formatDate(f.closing_on, lang) : null;
  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <BackLink href="/akun">{t("Akun saya", "My account")}</BackLink>
        <div className="mt-2"><PageHeader pic="door" title={on ? t("Akun ini akan dihapus", "This account will be deleted") : t("Hapus akun", "Delete account")}
          subtitle={on ? undefined : t("Kami tanya beberapa hal dulu, supaya Anda tidak kehilangan data yang masih dibutuhkan.", "A few questions first, so you don't lose data you still need.")} /></div>
      </div>
      {!f ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t("Halaman ini belum bisa dibuka. Coba lagi nanti.", "This page can't open yet. Try again later.")}</p>
      ) : f.founding ? (
        <p className="slab rounded-2xl bg-white p-5 text-stone-700">{t("Ini akun utama Kozin. Akun ini tidak bisa dihapus dari sini.", "This is Kozin's main account. It can't be deleted from here.")}</p>
      ) : on ? (
        <>
          <section className="slab space-y-4 rounded-2xl bg-white p-5 sm:p-6">
            <p>{t("Semua data, foto, dan login dihapus pada ", "All data, photos and logins are deleted on ")}<b>{on}</b>. {t("Sampai hari itu semuanya masih bisa dipakai seperti biasa.", "Until then everything works as usual.")}</p>
            <CancelClose />
          </section>
          <section className="slab overflow-hidden rounded-2xl bg-white">
            <div className="p-5 pb-4"><h2 className="text-lg">{t("Unduh salinan data Anda", "Download a copy of your data")}</h2><p className="text-sm text-stone-600">{t("Excel dan foto dalam satu ZIP, bisa dibuka tanpa Kozin. Terbuka untuk semua paket sampai akunnya dihapus.", "Excel and photos in one ZIP that opens without Kozin. Open to every plan until the account is deleted.")}</p></div>
            <BackupButton />
          </section>
        </>
      ) : (
        <CloseSteps facts={f} free={user.plan?.plan === "free"} canBackup={planHas(user.plan, "pro")} email={SITE.email} whatsapp={SITE.whatsappText} />
      )}
    </div>
  );
}
