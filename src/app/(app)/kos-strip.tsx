import Link from "next/link";
import { Pencil } from "lucide-react";
import { sources } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n";
import { TYPE_STYLE, kosInitials, loadKosCard, typeLabel } from "@/lib/kos-profile";

// Small kos card beside the Dashboard's title: logo, name and who can rent.
// The full card (address, map) lives in the setup guide and Pengaturan.
export async function KosStrip({ owner }: { owner: boolean }) {
  const [{ t }, supabase] = await Promise.all([getT(), createClient()]);
  const kos = await loadKosCard(supabase, (await sources()).kos);
  if (!kos.name) return null;
  return (
    <section
      aria-label={t("Kartu kos", "Kos card")}
      className="slab flex w-full items-center gap-3 rounded-2xl bg-white p-2.5 text-stone-900 sm:w-auto"
    >
      {kos.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
        <img src={kos.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-stone-200" />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand font-display text-base font-bold text-cream">
          {kosInitials(kos.name)}
        </span>
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate font-display text-base font-bold leading-tight text-cat-online-ink">{kos.name}</p>
      {kos.types.length === 0 ? (
        <p className="text-xs font-medium text-stone-600">
          {kos.category === "kos" ? t("Kos · sewa per kamar", "Boarding house · by the room") : t("Kontrakan · sewa rumah utuh", "House rental · whole house")}
        </p>
      ) : (
        <ul className="flex flex-wrap gap-1.5" aria-label={t("Siapa yang boleh menyewa", "Who can rent")}>
          {kos.types.map((x) => (
            <li key={x} className={"inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold " + (TYPE_STYLE[x] ?? "")}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              {typeLabel(x, t)}
            </li>
          ))}
        </ul>
      )}
      </div>
      {owner && (
        <Link href="/setup" aria-label={t("Ubah data kos", "Edit kos details")} title={t("Ubah data kos", "Edit kos details")} className="ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-cat-online-ink hover:bg-stone-100">
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
