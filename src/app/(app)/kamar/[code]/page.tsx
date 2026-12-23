import { BlurredAmount } from "@/components/money-blur";
import { EditSettingLink } from "@/components/edit-setting-link";
import { isOwner } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { word } from "@/lib/i18n-shared";
import Link from "next/link";
import { ArrowLeft, Armchair, Wind, Zap } from "lucide-react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rupiah } from "@/lib/format";
import { getRoom, STATUS_LABEL, STATUS_STYLE } from "@/lib/rooms";
import { RoomForm } from "./room-form";
import { TenantPanel } from "./tenant-panel";

export const generateMetadata = () => titled("Detail kamar", "Room details");

export default async function RoomPage({ params }: PageProps<"/kamar/[code]">) {
  const { code } = await params;
  const supabase = await createClient();
  const [{ t, lang }, owner] = await Promise.all([getT(), isOwner()]);
  const [room, { data: settings }, { data: rr }] = await Promise.all([
    getRoom(code),
    supabase.from("property_settings").select("rate_single, rate_couple, room_size").maybeSingle(),
    // Owner-only table (RLS): a room's own price, if it has one.
    owner ? supabase.from("room_rates").select("rate_single, rate_couple, reason, room:rooms!inner(code)").eq("room.code", code).maybeSingle() : { data: null },
  ]);
  if (!room) notFound();
  const noAccess = <BlurredAmount />;
  const single = rr?.rate_single ?? settings?.rate_single;
  const couple = rr?.rate_couple ?? settings?.rate_couple;
  const special = rr?.reason ? ` (${rr.reason})` : t(" (harga kamar ini)", " (this room's price)");

  return (
    <div className="space-y-6">
      <div>
        <Link href="/kamar" className="text-sm font-medium text-emerald-700 hover:underline">
          <span className="inline-flex items-center gap-1.5">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t("Semua kamar", "All rooms")}
          </span>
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
        <Info label={t("Sewa single", "Single rent") + (rr?.rate_single != null ? special : "")} value={owner ? rupiah(single) : noAccess} edit={owner ? t("harga sewa", "rent") : undefined} />
        <Info label={t("Sewa pasutri", "Couple rent") + (rr?.rate_couple != null ? special : "")} value={owner ? rupiah(couple) : noAccess} edit={owner ? t("harga sewa", "rent") : undefined} />
      </dl>

      {/* Straight to this room's meter number, AC and item list. */}
      <nav aria-label={t("Pintasan kamar", "Room shortcuts")} className="flex flex-wrap gap-2">
        {[
          { href: `/fasilitas/${room.code}#meter`, label: t("Token listrik", "Electricity token"), icon: Zap },
          { href: `/fasilitas/${room.code}#ac`, label: t("Servis AC", "AC service"), icon: Wind },
          { href: `/fasilitas/${room.code}`, label: t("Fasilitas kamar", "Room facilities"), icon: Armchair },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-emerald-800 ring-1 ring-stone-300 hover:bg-stone-50"
          >
            <l.icon className="h-4 w-4" aria-hidden="true" />
            {l.label}
          </Link>
        ))}
      </nav>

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

function Info({ label, value, edit }: { label: string; value: React.ReactNode; edit?: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <dt className="flex items-center justify-between gap-2 text-xs font-medium text-stone-500">
        {label}
        {edit && <EditSettingLink href="/pengaturan?tab=harga#s-rent" what={edit} className="-my-3 -mr-2" />}
      </dt>
      <dd className="mt-1 font-display text-base font-semibold tabular text-stone-900">{value}</dd>
    </div>
  );
}
