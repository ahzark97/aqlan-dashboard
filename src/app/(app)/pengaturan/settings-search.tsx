"use client";

import Link from "next/link";
import { useId, useState } from "react";
import {
  BadgePercent, BedDouble, Bell, Bike, Building2, CalendarDays, UsersRound, CalendarPlus, Crown, DatabaseBackup, FileUp, UserX, Presentation, FileCheck2, FileSignature, HandPlatter, Home, Landmark, MessageSquareText, QrCode, Search, Signature, Timer, UserCog, UserPlus, Wallet, Wind, Wrench, X, type LucideIcon,
} from "lucide-react";
import { useHouse, useT } from "@/components/lang-provider";

type Tab = "harga" | "kos" | "tim" | "email" | "langganan";
type Entry = { tab: Tab; id: string; to?: string; title: [string, string]; words: string; Icon: LucideIcon; tone: string };

// Every setting the owner can change, with the words people might type.
// Opening one switches to its tab, scrolls there and highlights it.
const ENTRIES: Entry[] = [
  { tab: "harga", id: "s-rent", title: ["Harga sewa bulanan", "Monthly rent"], words: "sewa harga putri putra pasutri bulanan rent price", Icon: Home, tone: "bg-cat-online text-cat-online-ink" },
  { tab: "harga", id: "s-fees", title: ["DP, deposit dan biaya tamu", "Down payment, deposit and guest fee"], words: "dp uang muka deposit jaminan tamu menginap malam kerabat rekan adik saudara harian per hari guest fee relative daily", Icon: Wallet, tone: "bg-cat-pay text-cat-pay-ink" },
  { tab: "harga", id: "s-bank", title: ["Rekening untuk transfer", "Account for transfers"], words: "rekening bank transfer norek nomor atas nama account", Icon: Landmark, tone: "bg-cat-net text-cat-net-ink" },
  { tab: "harga", id: "s-payout", title: ["Cara bayar lain", "Other ways to pay"], words: "cara bayar qris dana gopay ovo shopeepay ewallet e-wallet dompet digital rekening kedua payment method", Icon: QrCode, tone: "bg-cat-online text-cat-online-ink" },
  { tab: "harga", id: "bayar-di-muka", title: ["Potongan bayar di muka", "Prepay discounts"], words: "diskon bayar di muka prepay pay ahead potongan 3 6 12 bulan discount", Icon: BadgePercent, tone: "bg-cat-power text-cat-power-ink" },
  { tab: "harga", id: "denda", title: ["Denda telat", "Late fees"], words: "denda telat terlambat late fee keluar paksa usir", Icon: Timer, tone: "bg-cat-pay text-cat-pay-ink" },
  { tab: "harga", id: "s-day-rent", title: ["Sewa harian untuk umum", "Rooms by the day"], words: "sewa harian umum tamu per hari penginapan kamar kosong daily rent day guest public", Icon: CalendarDays, tone: "bg-cat-pay text-cat-pay-ink" },
  { tab: "harga", id: "s-monthly-fees", title: ["Biaya bulanan penghuni", "Monthly fees for tenants"], words: "biaya bulanan air parkir wifi internet listrik motor mobil water monthly fee", Icon: CalendarPlus, tone: "bg-cat-water text-cat-water-ink" },
  { tab: "harga", id: "s-parking", title: ["Parkir dan kendaraan", "Parking and vehicles"], words: "parkir kendaraan motor mobil sepeda plat nomor tempat batas biaya parking vehicle car bike plate limit", Icon: Bike, tone: "bg-cat-net text-cat-net-ink" },
  { tab: "kos", id: "", to: "/setup#sorot", title: ["Data kos", "Kos details"], words: "nama kos alamat jenis putri putra campur texas pasutri logo peta tanggal buka", Icon: Building2, tone: "bg-cat-online text-cat-online-ink" },
  { tab: "kos", id: "", to: "/setup?step=2#sorot", title: ["Kamar per lantai", "Rooms by floor"], words: "kamar rumah blok tambah hapus lantai kode nomor room add delete floor", Icon: BedDouble, tone: "bg-cat-online text-cat-online-ink" },
  { tab: "harga", id: "", to: "/setup?step=3#sorot", title: ["Harga per kamar", "Room prices"], words: "harga kamar beda khusus room price special different", Icon: BadgePercent, tone: "bg-cat-pay text-cat-pay-ink" },
  { tab: "kos", id: "dokumen", title: ["Dokumen penghuni", "Tenant documents"], words: "dokumen ktp buku nikah kk kartu keluarga syarat wajib documents", Icon: FileCheck2, tone: "bg-cat-net text-cat-net-ink" },
  { tab: "kos", id: "s-contract", title: ["Kontrak dan peraturan properti", "Contract and house rules"], words: "kontrak digital perjanjian sewa peraturan tata tertib tanda tangan contract agreement house rules sign", Icon: FileSignature, tone: "bg-cat-online text-cat-online-ink" },
  { tab: "kos", id: "", to: "/poster", title: ["Poster dan tanda", "Posters and signs"], words: "poster tanda cetak print aturan kulkas toilet dapur sepatu disewakan rokok cctv wifi tata tertib stiker sign", Icon: Presentation, tone: "bg-cat-pay text-cat-pay-ink" },
  { tab: "kos", id: "", to: "/alat", title: ["Alat & panduan", "Tools & guides"], words: "alat panduan kwitansi manual teks iklan mamikos facebook promosi advert receipt kalkulator untung hitung cara menagih contoh kontrak tools guide calculator profit", Icon: Presentation, tone: "bg-cat-online text-cat-online-ink" },
  { tab: "kos", id: "", to: "/pengaturan/impor", title: ["Impor data", "Import data"], words: "impor import excel csv google sheets pindah data lama masukkan daftar penghuni upload unggah migrasi penghuni lama riwayat biaya pengeluaran barang inventaris fasilitas", Icon: FileUp, tone: "bg-cat-net text-cat-net-ink" },
  { tab: "kos", id: "", to: "/akun/hapus", title: ["Hapus akun", "Delete account"], words: "hapus akun tutup akun berhenti keluar delete account close stop", Icon: UserX, tone: "bg-stone-100 text-stone-600" },
  { tab: "kos", id: "", to: "/pengaturan/backup", title: ["Backup data", "Data backup"], words: "backup cadangan unduh semua data zip excel foto ekspor export download", Icon: DatabaseBackup, tone: "bg-cat-online text-cat-online-ink" },
  { tab: "tim", id: "s-upkeep", title: ["Servis gedung", "Building upkeep"], words: "servis gedung kuras toren pest control tukang listrik pipa cat upkeep", Icon: Wrench, tone: "bg-cat-water text-cat-water-ink" },
  { tab: "harga", id: "s-layanan", title: ["Layanan untuk penghuni", "Services for tenants"], words: "layanan galon gas laundry cleaning penghuni services", Icon: HandPlatter, tone: "bg-cat-online text-cat-online-ink" },
  { tab: "tim", id: "s-commission", title: ["Agen dan penjaga kos", "Agent and caretaker"], words: "agen komisi penjaga gaji whatsapp caretaker salary commission", Icon: UserCog, tone: "bg-cat-pay text-cat-pay-ink" },
  { tab: "tim", id: "", to: "/setup/staf#sorot", title: ["Akun staf", "Staff accounts"], words: "staf staff penjaga undang invite akses login akun keuangan access caretaker", Icon: UserPlus, tone: "bg-cat-net text-cat-net-ink" },
  { tab: "tim", id: "s-jobs", title: ["Siapa mengerjakan apa", "Who does what"], words: "tugas otomatis bagi staf kebersihan keuangan keamanan perbaikan jenis task assign auto cleaning finance security repair", Icon: UsersRound, tone: "bg-cat-pay text-cat-pay-ink" },
  { tab: "tim", id: "s-ac", title: ["Servis AC", "AC service"], words: "ac teknisi servis air conditioner", Icon: Wind, tone: "bg-cat-water text-cat-water-ink" },
  { tab: "tim", id: "", to: "/tugas#laporan", title: ["Laporan penghuni lewat QR", "Tenant reports by QR"], words: "komplain keluhan laporan lapor rusak qr tugas penghuni complaint report problem task", Icon: Wrench, tone: "bg-cat-water text-cat-water-ink" },
  { tab: "email", id: "s-email", title: ["Email dan notifikasi", "Emails and notifications"], words: "email peringatan pagi notifikasi notification alert harian daily matikan turn off mute", Icon: Bell, tone: "bg-cat-power text-cat-power-ink" },
  { tab: "email", id: "s-templates", title: ["Kata-kata pesan WhatsApp", "WhatsApp message wording"], words: "pesan whatsapp wa kata teks pengingat kwitansi teknisi template reminder receipt message", Icon: MessageSquareText, tone: "bg-cat-online text-cat-online-ink" },
  { tab: "tim", id: "", to: "/bill#types", title: ["Jenis biaya operasional", "Operating cost types"], words: "jenis kategori biaya pengeluaran laporan custom category expense cost type report", Icon: Wallet, tone: "bg-cat-water text-cat-water-ink" },
  { tab: "email", id: "", to: "/akun/tanda-tangan#sorot", title: ["Tanda tangan di kwitansi", "Signature on receipts"], words: "tanda tangan ttd paraf kwitansi tagihan pdf signature sign receipt", Icon: Signature, tone: "bg-cat-pay text-cat-pay-ink" },
  { tab: "langganan", id: "", title: ["Langganan Kozin", "Kozin subscription"], words: "langganan paket upgrade pro juragan bayar kozin plan billing subscription", Icon: Crown, tone: "bg-cat-pay text-cat-pay-ink" },
];

const TAB_NAME: Record<Tab, [string, string]> = {
  harga: ["Harga & tagihan", "Prices & bills"],
  kos: ["Dokumen & alat", "Documents & tools"],
  tim: ["Staf & servis", "Staff & service"],
  email: ["Pesan & email", "Messages & email"],
  langganan: ["Langganan", "Subscription"],
};

// Parts of the page that open by themselves (message-sender) listen for this.
const flash = () => setTimeout(() => window.dispatchEvent(new HashChangeEvent("hashchange")), 120);

export function SettingsSearch() {
  const t = useT();
  const id = useId();
  const [q, setQ] = useState("");
  const house = useHouse();
  const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const hits = terms.length
    ? ENTRIES.filter((e) => {
        if (house && e.id === "bayar-di-muka") return false; // not for a kontrakan
        const hay = `${e.title[0]} ${e.title[1]} ${e.words}`.toLowerCase();
        return terms.every((w) => hay.includes(w));
      })
    : [];
  const href = (e: Entry) => e.to ?? (e.tab === "langganan" ? "/langganan#sorot" : e.tab === "email" ? `/pesan#${e.id}` : `/pengaturan?tab=${e.tab}#${e.id}`);

  return (
    <div className="w-full sm:w-72">
      <div className="relative">
        <label htmlFor={id} className="sr-only">{t("Cari pengaturan", "Search settings")}</label>
        <div className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-stone-200 focus-within:ring-2 focus-within:ring-brand">
          <Search className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
          <input
            id={id}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQ("")}
            placeholder={t("Cari pengaturan…", "Search settings…")}
            autoComplete="off"
            className="min-h-11 w-full bg-transparent text-sm text-stone-900 outline-none placeholder:text-stone-500 [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label={t("Hapus pencarian", "Clear search")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {terms.length > 0 && (
          <div className="absolute inset-x-0 top-full z-20 mt-2 rounded-2xl bg-white p-1.5 shadow-xl ring-1 ring-stone-200">
            {hits.length === 0 ? (
              <p className="px-3 py-4 text-sm text-stone-600">{t("Tidak ketemu. Coba kata lain, mis. \u201csewa\u201d atau \u201cAC\u201d.", "Nothing found. Try another word, e.g. \u201crent\u201d or \u201cAC\u201d.")}</p>
            ) : (
              <ul>
                {hits.map((e) => (
                  <li key={e.to ?? e.tab + e.id}>
                    <Link href={href(e)} onClick={() => { setQ(""); flash(); }}
                      className="flex min-h-12 items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-stone-50">
                      <span className={"inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl " + e.tone} aria-hidden="true">
                        <e.Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-stone-900">{t(...e.title)}</span>
                        <span className="block text-xs text-stone-500">{e.to ? t("Akun saya", "My account") : t(...TAB_NAME[e.tab])}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
