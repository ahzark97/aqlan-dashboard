import { PlanName } from "@/components/plan-tag";
import { Check, ChevronDown, Clock, X } from "lucide-react";
import type { T } from "@/lib/i18n-shared";
import { PLANS } from "@/lib/site";

// true = included, false = not, "soon" = planned, text = the limit itself.
type Cell = boolean | "soon" | string;

// Every feature per plan, behind one tap under the price cards. It must match
// PLANS in site.ts and the plan locks in the app (planHas, migration 0058).
// Juragan itself is not open yet, which its column head says.
export function PlanTable({ t }: { t: T }) {
  const no = t("tanpa batas", "no limit");
  const groups: [string, [string, Cell, Cell, Cell][]][] = [
    [t("Batas", "Limits"), [
      [t("Jumlah properti", "Properties"), "1", "1", "2–8"],
      [t("Kamar atau rumah", "Rooms or houses"), "10", no, no],
      [t("Akun staf", "Staff accounts"), false, "3", no],
    ]],
    [t("Kamar & penghuni", "Rooms & tenants"), [
      [t("Denah kamar dan statusnya", "Room map with each room's status"), true, true, true],
      [t("Data penghuni dan foto KTP", "Tenant records and ID photos"), true, true, true],
      [t("Impor penghuni dan riwayat penghuni lama dari Excel", "Import tenants and past tenants from Excel"), true, true, true],
      [t("Booking, DP, dan deposit", "Bookings, down payments and deposits"), true, true, true],
      [t("Pesan kamar sebelum kosong", "Book a room before it's empty"), true, true, true],
      [t("Kendaraan penghuni, biaya dan batas parkir", "Tenants' vehicles, parking fees and limits"), true, true, true],
      [t("Riwayat penghuni lama dan cara bayarnya", "Past tenants and how they paid"), true, true, true],
      [t("Kontrakan: denah jalan per blok, sewa per 1–36 bulan, pengingat masa sewa, serah terima rumah", "Houses: a street map by block, rent per 1–36 months, renewal reminder, handover checklist"), true, true, true],
      [t("Diskon dan harga promo", "Discounts and promo prices"), true, true, true],
      [t("Bayar di muka dengan potongan", "Paying ahead with a discount"), true, true, true],
      [t("Kos: tamu menginap, per orang per malam", "Kos: overnight guests, per person per night"), true, true, true],
      [t("Kos: sewa harian untuk kerabat penghuni", "Kos: rooms by the day for a tenant's relatives"), true, true, true],
      [t("Kos: sewa harian untuk umum, di kamar kosong", "Kos: empty rooms by the day for the public"), false, true, true],
      [t("Kalender kamar", "Room calendar"), false, true, true],
      [t("Scan KTP", "ID scan"), false, "soon", "soon"],
      [t("Kontrak digital dan peraturan", "Digital contract and house rules"), false, true, true],
      [t("Simpan kontrak bermeterai", "Keep the contract with e-meterai"), false, true, true],
      [t("Pindah penghuni antar properti", "Move tenants between properties"), false, false, "soon"],
    ]],
    [t("Tagihan", "Bills"), [
      [t("Tagihan sewa disiapkan otomatis", "Automatic rent bills"), true, true, true],
      [t("Kirim ke WhatsApp, sekali ketuk", "Send on WhatsApp in one tap"), true, true, true],
      [t("Kata-kata pesan bisa diubah", "Message wording you can change"), true, true, true],
      [t("30+ pesan siap kirim untuk calon penyewa dan penghuni", "30+ ready-made messages for prospects and tenants"), true, true, true],
      [t("Simpan foto kos, siap disalin ke chat", "Keep photos of your kos, ready to paste in a chat"), false, true, true],
      [t("Kirim ke grup, atau semua penghuni satu per satu", "Send to a group, or to every tenant one by one"), false, true, true],
      [t("Tagihan dan kwitansi PDF", "PDF bills and receipts"), true, true, true],
      [t("Denda telat", "Late fees"), false, true, true],
      [t("Pengingat WhatsApp terkirim sendiri", "WhatsApp reminders that send themselves"), false, "soon", "soon"],
    ]],
    [t("Keuangan", "Money"), [
      [t("Biaya operasional dan biaya rutin", "Operating and recurring costs"), false, true, true],
      [t("Impor biaya dan barang dari Excel", "Import costs and items from Excel"), false, true, true],
      [t("Untung bersih terhitung sendiri", "Automatic net profit"), false, true, true],
      [t("Laporan Excel dan PDF", "Excel and PDF reports"), false, true, true],
      [t("Semua properti di satu layar, laporan gabungan", "All properties on one screen, combined report"), false, false, "soon"],
      [t("Bandingkan untung antar kamar", "Compare profit between rooms"), false, "soon", "soon"],
      [t("Peringatan tagihan listrik atau air tidak wajar", "Unusual power or water bill warning"), false, true, true],
      [t("Bandingkan untung antar properti", "Compare profit between properties"), false, false, "soon"],
      [t("Rekap bulanan untuk keluarga atau rekan", "Monthly recap for family or partners"), false, false, "soon"],
      [t("Bagi hasil untuk rekan usaha", "Profit sharing with business partners"), false, false, "soon"],
    ]],
    [t("Fasilitas & staf", "Facilities & staff"), [
      [t("Barang tiap kamar dan perbaikan", "Room items and repairs"), false, true, true],
      [t("Jadwal servis AC", "AC service dates"), false, true, true],
      [t("Daftar tugas untuk penjaga", "Automatic to-do list for the caretaker"), false, true, true],
      [t("Beri tugas ke semua staf atau satu orang, atau terbagi otomatis per jenis", "Give tasks to all staff or one person, or share them out by kind of work"), false, true, true],
      [t("Laporan kerusakan dari penghuni lewat QR", "Damage reports from tenants by QR code"), false, true, true],
      [t("Peran staf: cleaner, caretaker, admin, dengan riwayat perubahannya", "Staff roles: cleaner, caretaker, admin, with a history of their changes"), false, true, true],
      [t("Akses staf per properti", "Staff access per property"), false, false, "soon"],
      [t("Foto bukti kerja penjaga", "Photo proof of the caretaker's work"), false, true, true],
      [t("Foto kamar sebelum dan sesudah disewa", "Photos of a room before and after a stay"), false, true, true],
    ]],
    [t("Lainnya", "More"), [
      [t("Email pagi dan rekap malam", "Morning email and evening recap"), false, true, true],
      [t("Email langsung saat penghuni melapor kerusakan", "Email right away when a tenant reports damage"), false, true, true],
      [t("Login dua langkah dengan kode dari HP", "Two-step sign-in with a code from your phone"), true, true, true],
      [t("Backup semua data dan foto (ZIP)", "Backup of all your data and photos (ZIP)"), false, true, true],
      [t("Bantuan didahulukan", "Priority help"), false, false, true],
      [t("Poster kos siap cetak, dengan nama dan logo Anda", "Kos posters to print, with your name and logo"), true, true, true],
      [t("Bantuan setup langsung", "Hands-on setup help"), false, false, true],
    ]],
  ];
  const cell = (v: Cell) =>
    v === true ? (
      <><Check aria-hidden="true" className="mx-auto h-5 w-5 text-emerald-700" strokeWidth={2.6} /><span className="sr-only">{t("Ada", "Yes")}</span></>
    ) : v === false ? (
      <><X aria-hidden="true" className="mx-auto h-5 w-5 text-stone-400" /><span className="sr-only">{t("Tidak ada", "No")}</span></>
    ) : v === "soon" ? (
      <><Clock aria-hidden="true" className="mx-auto h-4.5 w-4.5 text-gold-700" /><span className="sr-only">{t("Segera", "Soon")}</span></>
    ) : (
      <span className="text-xs font-semibold leading-tight text-stone-800 sm:text-sm">{v}</span>
    );
  return (
    <details className="group mt-5">
      <summary className="key key-plain mx-auto flex min-h-12 w-full max-w-sm cursor-pointer list-none items-center justify-center gap-2 rounded-xl px-5 font-semibold">
        {t("Bandingkan semua fitur", "Compare every feature")}
        <ChevronDown aria-hidden="true" className="h-5 w-5 transition-transform group-open:rotate-180" />
      </summary>
      <div className="slab mt-6 rounded-2xl bg-white px-3 pb-4 pt-2 sm:px-7">
        <table className="w-full table-fixed text-sm">
          <caption className="sr-only">{t("Perbandingan fitur tiap paket", "What each plan includes")}</caption>
          <colgroup><col className="w-[43%] sm:w-[49%]" /><col /><col /><col /></colgroup>
          <thead>
            <tr>
              <td />
              {PLANS.map((p) => (
                <th key={p.id} scope="col" className="px-1 py-3 text-center align-top font-display text-sm font-bold text-stone-900 sm:text-lg">
                  <span className="flex min-h-7 items-center justify-center"><PlanName id={p.id} name={p.name} size="md" /></span>
                  <span className="block font-sans text-xs font-medium tabular-nums text-stone-600">{p.price ? `Rp${p.price / 1000}${t("rb", "k")}` : "Rp0"}</span>
                  {p.soon && <span className="block font-sans text-xs font-semibold text-gold-700">{t("Segera hadir", "Coming soon")}</span>}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map(([name, rows]) => (
            <tbody key={name}>
              <tr><th scope="rowgroup" colSpan={4} className="rounded-lg bg-air-ink/7 px-2.5 py-2 text-left font-display font-bold text-stone-900">{name}</th></tr>
              {rows.map(([what, ...cells]) => (
                <tr key={what} className="border-b border-stone-200 last:border-0">
                  <th scope="row" className="px-2.5 py-3 text-left font-normal leading-snug text-stone-800">{what}</th>
                  {cells.map((v, i) => <td key={i} className={"px-1 py-3 text-center " + (PLANS[i].featured ? "bg-air-pick" : "")}>{cell(v)}</td>)}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        <p className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-xs text-stone-600">
          <span className="inline-flex items-center gap-1"><Check aria-hidden="true" className="h-4 w-4 text-emerald-700" />{t("ada", "included")}</span>
          <span className="inline-flex items-center gap-1"><X aria-hidden="true" className="h-4 w-4 text-stone-400" />{t("tidak ada", "not included")}</span>
          <span className="inline-flex items-center gap-1"><Clock aria-hidden="true" className="h-3.5 w-3.5 text-gold-700" />{t("segera, belum ada tanggal", "soon, no date yet")}</span>
        </p>
      </div>
    </details>
  );
}
