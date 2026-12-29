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
  const open = user.plan?.close_open === true;
  const on = f?.closing_on ? formatDate(f.closing_on, lang) : null;
  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <BackLink href="/akun">{t("Akun saya", "My account")}</BackLink>
        <div className="mt-2"><PageHeader pic="door" title={on && open ? t("Akun ini akan dihapus", "This account will be deleted") : t("Hapus akun", "Delete account")}
          subtitle={on || !open ? undefined : t("Kami tanya beberapa hal dulu, supaya Anda tidak kehilangan data yang masih dibutuhkan.", "A few questions first, so you don't lose data you still need.")} /></div>
      </div>
      {!f ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t("Halaman ini belum bisa dibuka. Coba lagi nanti.", "This page can't open yet. Try again later.")}</p>
      ) : f.founding ? (
        <p className="slab rounded-2xl bg-white p-5 text-stone-700">{t("Ini akun utama Kozin. Akun ini tidak bisa dihapus dari sini.", "This is Kozin's main account. It can't be deleted from here.")}</p>
      ) : !open ? (
        <section className="slab space-y-4 rounded-2xl bg-white p-5 sm:p-6">
          <p className="text-stone-700">{on ? t("Penghapusan sedang dihentikan, jadi akun ini belum akan dihapus. Kalau nanti dilanjutkan, Anda dikabari lewat email minimal 3 hari sebelumnya.", "Deletion is paused, so this account won't be deleted for now. If it goes ahead later, you get an email at least 3 days before.") : t("Akun dihapus lewat email dulu. Tulis dari email yang Anda pakai di Kozin, dan sebutkan nama kosnya.", "For now, accounts are deleted by email. Write from the email you use in Kozin and name your kos.")}</p>
          {on ? <CancelClose /> : <a href={`mailto:${SITE.email}?subject=${encodeURIComponent(`Hapus akun Kozin: ${f.name}`)}`} className="key key-teal inline-flex min-h-12 items-center rounded-xl px-5 font-semibold">{t(`Tulis ke ${SITE.email}`, `Write to ${SITE.email}`)}</a>}
        </section>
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
