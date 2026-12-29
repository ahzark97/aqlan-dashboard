import { FileSpreadsheet, Images, IdCard } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { NeedsPlanPage } from "@/components/needs-plan";
import { NoAccessPage } from "@/components/no-access";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser, isOwner } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { planHas } from "@/lib/plan";
import { BackupButton } from "./backup-button";

export const generateMetadata = () => titled("Backup data", "Data backup");

export default async function BackupPage() {
  if (!(await isOwner())) return <NoAccessPage title={["Backup data", "Data backup"]} />;
  if (!planHas((await getCurrentUser()).plan, "pro")) return <NeedsPlanPage page="backup" />;
  const { t } = await getT();
  const inside = [
    { Icon: FileSpreadsheet, tone: "bg-cat-net text-cat-net-ink", name: "Excel", note: t("Kamar, penghuni, tagihan, biaya, fasilitas, kendaraan, tamu, layanan, tugas, diskon, harga", "Rooms, tenants, bills, costs, facilities, vehicles, guests, services, tasks, discounts, prices") },
    { Icon: Images, tone: "bg-cat-pay text-cat-pay-ink", name: t("Foto dan kontrak", "Photos and contracts"), note: t("Bukti bayar, struk, foto kamar, barang, dan tugas, kontrak, tata tertib", "Payment proofs, receipts, photos of rooms, items and tasks, house rules, contracts") },
    { Icon: IdCard, tone: "bg-stone-100 text-stone-600", name: t("Foto KTP: tidak ikut", "ID photos: left out"), note: t("Kecuali Anda mencentangnya di bawah", "Unless you tick it below") },
  ];
  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/pengaturan">{t("Pengaturan", "Settings")}</BackLink>
        <div className="mt-2"><PageHeader pic="safe" title={t("Backup data", "Data backup")} subtitle={t("Semua data Anda dalam satu file ZIP. Bisa dibuka tanpa Kozin.", "All your data in one ZIP file. It opens without Kozin.")} /></div>
      </div>
      <section className="slab overflow-hidden rounded-2xl bg-white">
        <ul className="grid gap-x-4 gap-y-3 p-4 sm:grid-cols-3 sm:p-5">
          {inside.map(({ Icon, tone, name, note }) => (
            <li key={name} className="flex items-start gap-3">
              <span aria-hidden="true" className={"grid h-10 w-10 shrink-0 place-items-center rounded-xl " + tone}><Icon className="h-5 w-5" /></span>
              <span className="min-w-0"><span className="block font-semibold leading-snug">{name}</span><span className="block text-sm text-stone-600">{note}</span></span>
            </li>
          ))}
        </ul>
        <BackupButton />
      </section>
    </div>
  );
}
