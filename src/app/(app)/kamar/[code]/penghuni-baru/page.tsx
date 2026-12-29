import { defaultTerm, isHouse } from "@/lib/house";
import { allowedOccupants } from "@/lib/kos-profile";
import { getT, titled } from "@/lib/i18n";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getRoom } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/server";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { TenantForm } from "./tenant-form";
import { loadDocRules } from "@/lib/doc-rules";
import { bookableFrom } from "@/lib/rooms";
import { loadParking } from "@/lib/vehicles";
import { todayJakarta } from "@/lib/invoices";
import { formatDate } from "@/lib/format";

export const generateMetadata = () => titled("Tambah penghuni", "Add tenant");

export default async function NewTenantPage({ params }: PageProps<"/kamar/[code]/penghuni-baru">) {
  const { code } = await params;
  const [user, room, { t, lang }] = await Promise.all([getCurrentUser(), getRoom(code), getT()]);
  if (!room) notFound();
  const today = todayJakarta();
  // Set when someone still lives here: this is then a booking for later.
  const from = bookableFrom(room, today);
  if (room.status !== "kosong" && !from) redirect(`/kamar/${code}`);

  if (!user.profile?.manages) {
    return (
      <div className="space-y-4">
        <PageHeader pic="person" title={`${t("Tambah penghuni", "Add tenant")} · ${room.code}`} />
        <p className="rounded-2xl bg-gold-50 p-4 text-sm text-stone-800 ring-1 ring-gold-200">
          {t(
            "Hanya pemilik dan admin yang bisa menambah penghuni, karena formulir ini menyimpan foto KTP.",
            "Only the owner and an admin can add tenants, because this form stores KTP photos.",
          )}
        </p>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: s } = await supabase
    .from("property_settings")
    .select("rate_single, rate_couple, rate_putra, security_deposit_amount, kos_types")
    .maybeSingle();
  // A room can have its own price (bigger room, own bathroom); blank = kos price.
  const { data: rr } = await supabase.from("room_rates").select("rate_single, rate_putra, rate_couple").eq("room_id", room.id).maybeSingle();

  // Only a kos of type 'pasutri' takes couples (set in the setup guide).
  // An empty list means the setup guide isn't filled in yet: no limit.
  const types = (s?.kos_types ?? []) as string[];
  const house = await isHouse();
  const occupants = allowedOccupants(types, house);
  const couplesAllowed = occupants.includes("pasutri");
  const [docRules, parking] = await Promise.all([loadDocRules(supabase), loadParking(supabase)]);

  return (
    <div className="space-y-8">
      <div>
        <BackLink href={`/kamar/${room.code}`}>
          {t("Kamar", "Room")} {room.code}
        </BackLink>
        <div className="mt-2">
          <PageHeader pic="person"
            title={from ? t(`Pesan kamar ${room.code}`, `Book room ${room.code}`) : t(`Tambah penghuni di ${room.code}`, `Add a tenant to ${room.code}`)}
            subtitle={
              from
                ? t(`${room.tenant_name} berencana keluar ${formatDate(room.end_date, lang)}. Penghuni berikutnya bisa masuk mulai ${formatDate(from, lang)}.`, `${room.tenant_name} plans to leave on ${formatDate(room.end_date, lang)}. The next tenant can move in from ${formatDate(from, lang)}.`)
                : !couplesAllowed
                ? undefined
                : room.has_couple_bed
                  ? t("Kamar ini punya ranjang pasutri 200×160.", "This room has a 200×160 couple bed.")
                  : t("Pasutri juga boleh menyewa kamar ini.", "Married couples may also rent this room.")
            }
          />
        </div>
      </div>
      <TenantForm
        code={room.code}
        defaults={{
          rateSingle: rr?.rate_single ?? s?.rate_single ?? null,
          rateCouple: rr?.rate_couple ?? s?.rate_couple ?? null,
          ratePutra: rr?.rate_putra ?? rr?.rate_single ?? s?.rate_putra ?? s?.rate_single ?? null,
          deposit: s?.security_deposit_amount ?? null,
          today,
          occupants,
          term: house ? await defaultTerm() : null,
          docRules,
          from,
          parking,
        }}
      />
    </div>
  );
}
