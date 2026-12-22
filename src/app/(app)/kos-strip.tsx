import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n";
import { TYPE_STYLE, kosInitials, loadKosCard, typeLabel } from "@/lib/kos-profile";

// Slim kos card at the top of the Dashboard: logo, name and who can rent.
// The full card (address, map) lives in the setup guide and Pengaturan.
export async function KosStrip({ owner }: { owner: boolean }) {
  const [{ t }, supabase] = await Promise.all([getT(), createClient()]);
  const kos = await loadKosCard(supabase);
  if (!kos.name) return null;
  return (
    <section
      aria-label={t("Kartu kos", "Kos card")}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-[#fffdf8] px-4 py-3 text-[#1c1917] shadow-[0_8px_20px_-12px_rgba(11,62,66,0.45)] ring-1 ring-[#dccdb2]"
    >
      {kos.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
        <img src={kos.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-[#e8dfd0]" />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0e4b50] font-display text-base font-extrabold text-[#f6f0e5]">
          {kosInitials(kos.name)}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-base font-extrabold leading-tight text-[#0e4b50]">{kos.name}</p>
        <p className="text-xs font-medium text-[#6b6257]">
          {kos.category === "kos" ? t("Kos · sewa per kamar", "Boarding house · by the room") : t("Kontrakan · sewa rumah utuh", "House rental · whole house")}
        </p>
      </div>
      {kos.types.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={t("Siapa yang boleh menyewa", "Who can rent")}>
          {kos.types.map((x) => (
            <li key={x} className={"inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold " + (TYPE_STYLE[x] ?? "")}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              {typeLabel(x, t)}
            </li>
          ))}
        </ul>
      )}
      {owner && (
        <Link href="/setup" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-[#0e4b50] hover:bg-[#f6f0e5]">
          {t("Ubah", "Edit")}
        </Link>
      )}
    </section>
  );
}
