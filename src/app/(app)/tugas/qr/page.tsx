import { headers } from "next/headers";
import qrcode from "qrcode-generator";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/ledger";
import { sources, getCurrentUser } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { NewQr, PrintButton } from "./parts";

export const generateMetadata = () => titled("QR laporan kamar", "Room report QR codes");

// Owner only: one card per room to print and put up in the room.
export default async function QrPage() {
  const [{ t }, user, supabase, h] = await Promise.all([getT(), getCurrentUser(), createClient(), headers()]);
  const owner = user.profile?.role === "owner";
  const src = await sources();
  const [{ data: rooms }, { data: links }, { data: s }] = await Promise.all([
    supabase.from("rooms").select("id, code").order("code"),
    owner ? supabase.from("report_links").select("room_id, code") : { data: null },
    supabase.from(src.kos).select("property_name, reports_on").maybeSingle(),
  ]);
  const host = h.get("host") ?? "";
  const base = /^localhost:\d+$/.test(host) ? `http://${host}` : SITE_URL;
  const code = new Map((links ?? []).map((l) => [l.room_id as string, l.code as string]));
  if (!owner || !s?.reports_on) {
    return (
      <div className="space-y-6">
        <BackLink href="/tugas">{t("Tugas", "Tasks")}</BackLink>
        <EmptyState pic="shield">{owner ? t("Nyalakan dulu laporan penghuni di halaman Tugas.", "First switch on tenant reports on the Tasks page.") : t("Hanya pemilik yang bisa melihat QR kamar.", "Only an owner can see the room QR codes.")}</EmptyState>
      </div>
    );
  }
  const svg = (url: string) => {
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  };
  return (
    <div className="space-y-6">
      <div className="space-y-3 print:hidden">
        <BackLink href="/tugas">{t("Tugas", "Tasks")}</BackLink>
        <h1 className="text-3xl">{t("QR laporan kamar", "Room report QR codes")}</h1>
        <p className="max-w-prose text-sm text-stone-600">{t("Cetak, lalu tempel di dalam kamar masing-masing, bukan di lorong: siapa pun yang memindainya bisa melihat laporan kamar itu. Kamar kosong baru bisa melapor setelah ada penghuninya.", "Print and put each one inside its own room, not in the hallway: anyone who scans it can see that room's reports. An empty room works once someone lives there.")}</p>
        <PrintButton />
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3">
        {(rooms ?? []).map((r) => {
          const c = code.get(r.id);
          return (
            <li key={r.id} className="slab break-inside-avoid rounded-2xl bg-white p-4 text-center print:border print:border-stone-300 print:bg-snow print:shadow-none">
              <p className="font-display text-xl font-bold text-stone-900 print:text-black">{t(`Kamar ${r.code}`, `Room ${r.code}`)}</p>
              <p className="text-xs text-stone-600 print:text-black">{s.property_name}</p>
              {/* Always dark on white, so phones can read it in dark mode too. */}
              {c && <div role="img" aria-label={t(`QR kamar ${r.code}`, `QR code of room ${r.code}`)} className="mx-auto my-3 max-w-40 rounded-lg p-2 [&>svg]:h-auto [&>svg]:w-full" style={{ background: "#fff" }} dangerouslySetInnerHTML={{ __html: svg(`${base}/lapor/${c}`) }} />}
              <p className="text-xs font-medium text-stone-700 print:text-black">{t("Ada yang rusak? Pindai untuk lapor.", "Something broken? Scan to report it.")}</p>
              <NewQr roomId={r.id} code={r.code} has={Boolean(c)} link={c ? `${base}/lapor/${c}` : null} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
