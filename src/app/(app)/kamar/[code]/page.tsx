import { blockLetter } from "@/lib/room-code";
import { perTerm } from "@/lib/rent-term";
import { defaultTerm, isHouse } from "@/lib/house";
import { allowedOccupants } from "@/lib/kos-profile";
import { BackLink } from "@/components/back-link";
import { BlurredAmount } from "@/components/money-blur";
import { EditSettingLink } from "@/components/edit-setting-link";
import { sources, isCleaner, isOwner, seesMoney } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { word } from "@/lib/i18n-shared";
import Link from "next/link";
import { Armchair, Wind, Zap } from "lucide-react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rupiah } from "@/lib/format";
import { getRoom, STATUS_LABEL, STATUS_STYLE } from "@/lib/rooms";
import { RoomPhotos } from "../room-photos";
import { RoomForm } from "./room-form";
import { TenantPanel, tenanciesIn } from "./tenant-panel";

export const generateMetadata = () => titled("Detail kamar", "Room details");

export default async function RoomPage({ params, searchParams }: PageProps<"/kamar/[code]">) {
  const [{ code }, { tab }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const [{ t, lang }, owner, money, cleaner] = await Promise.all([getT(), isOwner(), seesMoney(), isCleaner()]);
  const src = await sources();
  if (!cleaner) void tenanciesIn(code); // the tenant panel needs it next
  const [room, { data: settings }, { data: rr }] = await Promise.all([
    getRoom(code),
    supabase.from(src.kos).select("rate_single, rate_putra, rate_couple, room_size, kos_types").maybeSingle(),
    // Only for who may see the money (RLS): a room's own price, if it has one.
    money ? supabase.from("room_rates").select("rate_single, rate_putra, rate_couple, reason, room:rooms!inner(code)").eq("room.code", code).maybeSingle() : { data: null },
  ]);
  if (!room) notFound();
  const noAccess = <BlurredAmount />;
  const house = await isHouse();
  const term = await defaultTerm();
  // The prices this kos uses, the room's own one first (same order as the new tenant form).
  const prices = allowedOccupants((settings?.kos_types ?? []) as string[], house).map((who) => ({
    putri: { label: house ? t("Sewa", "Rent") + " " + perTerm(term, t) : t("Sewa putri", "Women's rent"), own: rr?.rate_single, value: rr?.rate_single ?? settings?.rate_single },
    putra: { label: t("Sewa putra", "Men's rent"), own: rr?.rate_putra ?? rr?.rate_single, value: rr?.rate_putra ?? rr?.rate_single ?? settings?.rate_putra ?? settings?.rate_single },
    pasutri: { label: t("Sewa pasutri", "Couple rent"), own: rr?.rate_couple, value: rr?.rate_couple ?? settings?.rate_couple },
  })[who]);
  const special = rr?.reason ? ` (${rr.reason})` : t(" (harga kamar ini)", " (this room's price)");

  const roomPart = (
    <div className="space-y-6">
      <dl className="slab grid grid-cols-2 gap-1.5 rounded-2xl bg-white p-2 sm:gap-2 sm:p-2.5 lg:grid-cols-4">
        <Info label={t("Ukuran", "Size")} value={settings?.room_size ?? "—"} />
        {!house && <Info label={t("Ranjang", "Bed")} value={room.has_couple_bed ? t("Pasutri 200×160", "Couple 200×160") : "Single"} />}
        {!cleaner && prices.map((p) => (
          <Info key={p.label} label={p.label + (p.own != null ? special : "")} value={money ? (p.value == null ? "–" : rupiah(p.value)) : noAccess} edit={owner ? t("harga sewa", "rent") : undefined} />
        ))}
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
            className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold"
          >
            <l.icon className="h-4 w-4" aria-hidden="true" />
            {l.label}
          </Link>
        ))}
      </nav>

      {!cleaner && <RoomForm
        code={room.code}
        hasTenant={Boolean(room.tenancy_id)}
        values={{
          availability: room.blocked_reason ?? "rentable",
          hasCoupleBed: room.has_couple_bed,
          notes: room.notes ?? "",
        }}
      />}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/kamar">{t("Semua kamar", "All rooms")}</BackLink>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl sm:text-4xl">{t("Kamar", "Room")} {room.code}</h1>
          <span className={"rounded-full px-2.5 py-0.5 text-sm font-semibold " + STATUS_STYLE[room.status]}>
            {word(STATUS_LABEL[room.status], lang)}
          </span>
        </div>
        <p className="mt-1 text-sm text-stone-500">{house ? `${t("Blok", "Block")} ${blockLetter(room.floor)}` : `${t("Lantai", "Floor")} ${room.floor}`}</p>
      </div>

      {/* A cleaner takes the photos and checks the items; who lives here is not shown. */}
      {cleaner ? <>{roomPart}{room.tenancy_id && <RoomPhotos tenancyId={room.tenancy_id} />}</> : <TenantPanel room={room} roomPart={roomPart} tab={tab === "tagihan" || tab === "kamar" ? tab : "penghuni"} />}
    </div>
  );
}

function Info({ label, value, edit }: { label: string; value: React.ReactNode; edit?: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between rounded-xl bg-stone-50 p-3 sm:px-4">
      <div className="min-w-0">
        <dt className="text-xs font-medium text-stone-600">{label}</dt>
        <dd className="mt-0.5 font-display text-base font-semibold tabular text-stone-900">{value}</dd>
      </div>
      {edit && <EditSettingLink small href="/pengaturan?tab=harga#s-rent" what={edit} className="-my-3 -mr-2" />}
    </div>
  );
}
