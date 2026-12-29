import Link from "next/link";
import { Check } from "lucide-react";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/page-header";
import { ProPreview, type Preview } from "@/components/pro-preview";
import { ProTag } from "@/components/plan-tag";
import { isOwner } from "@/lib/auth";

// Shown instead of a feature the kos's plan doesn't include. about: one line on
// what it does, so a Free owner knows what they are looking at.
export async function NeedsPlan({ what, about, plan = "Pro" }: { what: [string, string]; about?: [string, string]; plan?: string }) {
  const [{ t }, owner] = await Promise.all([getT(), isOwner()]);
  return (
    <div className="slab flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-5">
      <div className="min-w-0 flex-1 basis-56">
        {about && <p className="flex items-center gap-2 font-semibold text-stone-900">{t(what[0], what[1])}<ProTag /></p>}
        <p className="text-stone-700">
          {about ? t(about[0], about[1]) : <><ProTag className="mr-2 align-middle" />{t(`${what[0]} ada di paket ${plan} ke atas.`, `${what[1]} come${what[1].endsWith("s") ? "" : "s"} with ${plan} and up.`)}</>}
          {!owner && t(" Hubungi pemilik kos.", " Ask the kos owner.")}
        </p>
      </div>
      {owner && (
        <Link href="/langganan" className="key key-teal key-small inline-flex min-h-11 shrink-0 items-center rounded-xl px-5 font-semibold">
          {t("Lihat paket", "See plans")}
        </Link>
      )}
    </div>
  );
}

const PAGES: Record<Preview, { title: [string, string]; points: [string, string][] }> = {
  bill: {
    title: ["Biaya operasional", "Operating costs"],
    points: [
      ["Listrik, internet, air, dan gaji penjaga di satu daftar", "Power, internet, water and the caretaker's pay in one list"],
      ["Biaya rutin muncul sendiri, lengkap dengan jatuh temponya", "Recurring costs show up by themselves, with their due dates"],
      ["Semuanya dihitung ke untung bersih di Laporan", "All of it counts towards net profit in Reports"],
    ],
  },
  fac: {
    title: ["Fasilitas", "Facilities"],
    points: [
      ["Barang tiap kamar, dengan foto dan kondisinya", "Each room's items, with a photo and condition"],
      ["Jadwal servis AC dan perawatan gedung", "AC service and building upkeep dates"],
      ["Biaya perbaikan tercatat di Laporan", "Repair costs go into Reports"],
    ],
  },
  report: {
    title: ["Laporan Keuangan", "Financial Report"],
    points: [
      ["Untung bersih tiap bulan, setelah semua biaya", "Net profit every month, after all costs"],
      ["Dari mana uang masuk dan ke mana keluarnya", "Where money came from and where it went"],
      ["Unduh sebagai Excel atau PDF", "Download as Excel or PDF"],
    ],
  },
  calendar: {
    title: ["Kalender kamar", "Room calendar"],
    points: [
      ["Semua kamar dalam satu layar: terisi, dipesan, kosong", "Every room on one screen: lived in, booked, empty"],
      ["Tahu kapan kamar kosong, sebelum kosong", "Know when a room falls empty before it does"],
      ["Lihat per bulan atau setahun", "By month, or a year at once"],
    ],
  },
  backup: {
    title: ["Backup data", "Data backup"],
    points: [
      ["Semua data kos dalam satu file ZIP: Excel dan foto", "All your kos data in one ZIP file: Excel and photos"],
      ["Sekali ketuk, langsung tersimpan di HP atau komputer Anda", "One tap, saved to your own phone or computer"],
      ["Excel-nya terbuka tanpa Kozin", "The Excel file opens without Kozin"],
    ],
  },
  tasks: {
    title: ["Tugas", "Tasks"],
    points: [
      ["Beri tugas ke penjaga, sekali atau rutin", "Give the caretaker tasks, once or repeating"],
      ["Lihat foto hasil kerjanya", "See a photo of the result"],
      ["Penghuni melapor kerusakan lewat QR di kamar", "Tenants report damage with a QR code in the room"],
    ],
  },
};

// A whole page that comes with Pro: what it does, the way to get it, and a
// sample to look at.
export async function NeedsPlanPage({ page }: { page: Preview }) {
  const [{ t }, owner] = await Promise.all([getT(), isOwner()]);
  const { title, points } = PAGES[page];
  return (
    <div className="space-y-6">
      <PageHeader pic="shield" title={t(title[0], title[1])} />
      <div className="slab flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-2xl bg-white p-5">
        <div className="min-w-0 flex-1 basis-64">
          <p className="flex items-center gap-2 font-semibold text-stone-900"><ProTag />{t("Ada di paket Pro ke atas", "Comes with Pro and up")}</p>
          <ul className="mt-2 space-y-1.5 text-sm text-stone-700">
            {points.map(([id, en]) => <li key={id} className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />{t(id, en)}</li>)}
          </ul>
          {!owner && <p className="mt-2 text-sm text-stone-600">{t("Hubungi pemilik kos.", "Ask the kos owner.")}</p>}
        </div>
        {owner && <Link href="/langganan" className="key key-teal inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl px-6 font-semibold max-sm:w-full">{t("Lihat paket", "See plans")}</Link>}
      </div>
      <ProPreview of={page} />
    </div>
  );
}
