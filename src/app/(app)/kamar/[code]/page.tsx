import { BlurredAmount } from "@/components/money-blur";
import { isOwner } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { word } from "@/lib/i18n-shared";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rupiah } from "@/lib/format";
import { getRoom, STATUS_LABEL, STATUS_STYLE } from "@/lib/rooms";
import { RoomForm } from "./room-form";
import { TenantPanel } from "./tenant-panel";

export const generateMetadata = () => titled("Detail kamar", "Room details");

export default async function RoomPage({ params }: PageProps<"/kamar/[code]">) {
  const { code } = await params;
  const room = await getRoom(code);
  if (!room) notFound();

  const supabase = await createClient();
  const [{ t, lang }, owner] = await Promise.all([getT(), isOwner()]);
  const noAccess = <BlurredAmount />;
  const { data: settings } = await supabase
    .from("property_settings")
    .select("rate_single, rate_couple, room_size")
    .maybeSingle();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/kamar" className="text-sm font-medium text-emerald-700 hover:underline">
          ← {t("Semua kamar", "All rooms")}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl sm:text-4xl">{t("Kamar", "Room")} {room.code}</h1>
          <span className={"rounded-full px-2.5 py-0.5 text-sm font-semibold " + STATUS_STYLE[room.status]}>
            {word(STATUS_LABEL[room.status], lang)}
          </span>
        </div>
        <p className="mt-1 text-sm text-stone-500">{t("Lantai", "Floor")} {room.floor}</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Info label={t("Ukuran", "Size")} value={settings?.room_size ?? "—"} />
        <Info label={t("Ranjang", "Bed")} value={room.has_couple_bed ? t("Pasutri 200×160", "Couple 200×160") : "Single"} />
        <Info label={t("Sewa single", "Single rent")} value={owner ? rupiah(settings?.rate_single) : noAccess} />
        <Info label={t("Sewa pasutri", "Couple rent")} value={owner ? rupiah(settings?.rate_couple) : noAccess} />
      </dl>

      <TenantPanel room={room} />

      <RoomForm
        code={room.code}
        hasTenant={Boolean(room.tenancy_id)}
        values={{
          availability: room.blocked_reason ?? "rentable",
          hasCoupleBed: room.has_couple_bed,
          notes: room.notes ?? "",
        }}
      />
    </div>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <dt className="text-xs font-medium text-stone-500">{label}</dt>
      <dd className="mt-1 font-display text-base font-semibold tabular text-stone-900">{value}</dd>
    </div>
  );
}
