import { allowedOccupants } from "@/lib/kos-profile";
import { getT, titled } from "@/lib/i18n";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getRoom } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { TenantForm } from "./tenant-form";
import { loadDocRules } from "@/lib/doc-rules";

export const generateMetadata = () => titled("Tambah penghuni", "Add tenant");

export default async function NewTenantPage({ params }: PageProps<"/kamar/[code]/penghuni-baru">) {
  const { code } = await params;
  const [user, room, { t }] = await Promise.all([getCurrentUser(), getRoom(code), getT()]);
  if (!room) notFound();
  if (room.status !== "kosong") redirect(`/kamar/${code}`);

  if (user.profile?.role !== "owner") {
    return (
      <div className="space-y-4">
        <PageHeader pic="person" title={`${t("Tambah penghuni", "Add tenant")} · ${room.code}`} />
        <p className="rounded-2xl bg-gold-50 p-4 text-sm text-stone-800 ring-1 ring-gold-200">
          {t(
            "Hanya akun pemilik yang bisa menambah penghuni, karena formulir ini menyimpan foto KTP.",
            "Only an owner account can add tenants, because this form stores KTP photos.",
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
  const occupants = allowedOccupants(types);
  const couplesAllowed = occupants.includes("pasutri");
  const docRules = await loadDocRules(supabase);

  // Today's date in Jakarta, for the date picker limits.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

  return (
    <div className="space-y-8">
      <div>
        <Link href={`/kamar/${room.code}`} className="text-sm font-medium text-emerald-700 hover:underline">
          ← {t("Kamar", "Room")} {room.code}
        </Link>
        <div className="mt-2">
          <PageHeader pic="person"
            title={t(`Tambah penghuni di ${room.code}`, `Add a tenant to ${room.code}`)}
            subtitle={
              !couplesAllowed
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
          docRules,
        }}
      />
    </div>
  );
}
