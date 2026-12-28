import Image from "next/image";
import { BackLink } from "@/components/back-link";
import { NoAccessPage } from "@/components/no-access";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { loadSignature } from "@/lib/signature";
import { createClient } from "@/lib/supabase/server";
import { removeSignature } from "./actions";
import { SignaturePad } from "./pad";

export const generateMetadata = () => titled("Tanda tangan", "Signature");

export default async function SignaturePage({ searchParams }: PageProps<"/akun/tanda-tangan">) {
  const [user, { t }, { simpan }] = await Promise.all([getCurrentUser(), getT(), searchParams]);
  if (user.profile?.role !== "owner") return <NoAccessPage title={["Tanda tangan", "Signature"]} />;
  const now = await loadSignature(await createClient());
  return (
    <div className="max-w-xl space-y-6">
      <div className="space-y-2">
        <BackLink href="/akun">{t("Akun saya", "My account")}</BackLink>
        <PageHeader pic="person" title={t("Tanda tangan", "Signature")} subtitle={t(`Dicetak di kwitansi PDF, di atas nama ${user.profile.fullName}.`, `Printed on PDF receipts, above the name ${user.profile.fullName}.`)} />
      </div>
      {simpan === "ok" && now && (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
          {t("Tersimpan. Kwitansi berikutnya sudah memakai tanda tangan ini.", "Saved. The next receipt uses this signature.")}
        </p>
      )}
      {now && (
        <section className="slab space-y-3 rounded-2xl bg-white p-5">
          <h2 className="text-lg">{t("Yang dipakai sekarang", "In use now")}</h2>
          <div className="grid place-items-center rounded-xl p-4 ring-1 ring-stone-200" style={{ background: "#fff" }}>
            <Image unoptimized src={`data:image/png;base64,${Buffer.from(now).toString("base64")}`} alt={t("Tanda tangan Anda", "Your signature")} width={260} height={110} className="h-24 w-auto object-contain" />
          </div>
          <form action={removeSignature}>
            <button type="submit" className="key key-plain key-danger key-small min-h-11 text-sm font-semibold rounded-lg px-3">{t("Hapus tanda tangan", "Remove signature")}</button>
          </form>
        </section>
      )}
      <section className="slab space-y-3 rounded-2xl bg-white p-5">
        <h2 className="text-lg">{now ? t("Ganti tanda tangan", "Replace it") : t("Buat tanda tangan", "Add your signature")}</h2>
        <SignaturePad />
        <p className="text-xs text-stone-600">{t("Disimpan privat. Hanya pemilik kos ini yang bisa membukanya.", "Stored privately. Only this kos's owners can open it.")}</p>
      </section>
    </div>
  );
}
