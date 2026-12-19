import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getRoom } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { TenantForm } from "./tenant-form";

export const metadata = { title: "Tambah penghuni · Aqlan Residence" };

export default async function NewTenantPage({ params }: PageProps<"/kamar/[code]/penghuni-baru">) {
  const { code } = await params;
  const [user, room] = await Promise.all([getCurrentUser(), getRoom(code)]);
  if (!room) notFound();
  if (room.status !== "kosong") redirect(`/kamar/${code}`);

  if (user.profile?.role !== "owner") {
    return (
      <div className="space-y-4">
        <PageHeader title={`Tambah penghuni · ${room.code}`} />
        <p className="rounded-2xl bg-gold-50 p-4 text-sm text-stone-800 ring-1 ring-gold-200">
          Hanya akun pemilik yang bisa menambah penghuni, karena formulir ini menyimpan foto KTP.
        </p>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: s } = await supabase
    .from("property_settings")
    .select("rate_single, rate_couple, security_deposit_amount")
    .maybeSingle();

  // Today's date in Jakarta, for the date picker limits.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

  return (
    <div className="space-y-8">
      <div>
        <Link href={`/kamar/${room.code}`} className="text-sm font-medium text-emerald-700 hover:underline">
          ← Kamar {room.code}
        </Link>
        <div className="mt-2">
          <PageHeader
            title={`Tambah penghuni di ${room.code}`}
            subtitle={
              room.has_couple_bed
                ? "Kamar ini punya ranjang pasutri 200×160."
                : "Pasutri juga boleh menyewa kamar ini."
            }
          />
        </div>
      </div>
      <TenantForm
        code={room.code}
        defaults={{
          rateSingle: s?.rate_single ?? 2100000,
          rateCouple: s?.rate_couple ?? 2400000,
          deposit: s?.security_deposit_amount ?? 500000,
          today,
        }}
      />
    </div>
  );
}
