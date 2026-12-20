import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, rupiah } from "@/lib/format";
import { formatWhatsapp } from "@/lib/phone";
import { listRooms, type RoomRow } from "@/lib/rooms";
import { TenancyActions } from "./tenancy-panel-actions";
import { INVOICE_COLUMNS, STATUS_CHIP, invoiceTitle, toInvoice, type InvoiceRow } from "@/lib/invoices";

const DOC_LABEL: Record<string, string> = {
  ktp_tenant: "KTP penghuni",
  ktp_husband: "KTP suami",
  marriage_book: "Buku nikah",
  other: "Dokumen lain",
};

type Tenancy = {
  id: string;
  status: "active" | "booked";
  occupant_type: "single" | "married_couple";
  husband_name: string | null;
  start_date: string;
  monthly_rate: number;
  intro_rate: number | null;
  intro_months: number;
  deposit_amount: number;
  tenant: {
    id: string;
    full_name: string;
    whatsapp: string;
    occupation: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
  };
};

export async function TenantPanel({ room }: { room: RoomRow }) {
  if (room.status === "keluarga" || room.status === "perbaikan") {
    return (
      <Shell>
        <p className="text-sm text-stone-600">
          {room.status === "keluarga" ? "Dipakai keluarga, tidak disewakan." : "Sedang perbaikan, belum bisa disewa."}
        </p>
      </Shell>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("tenancies")
    .select(
      "id, status, occupant_type, husband_name, start_date, monthly_rate, intro_rate, intro_months, deposit_amount, tenant:tenants(id, full_name, whatsapp, occupation, emergency_contact_name, emergency_contact_phone)",
    )
    .eq("room_id", room.id)
    .in("status", ["active", "booked"])
    .order("start_date")
    .limit(1)
    .maybeSingle();
  const tenancy = data as unknown as Tenancy | null;

  if (!tenancy) {
    return (
      <Shell>
        <p className="text-sm text-stone-600">Kamar kosong dan siap disewakan.</p>
        <Link
          href={`/kamar/${room.code}/penghuni-baru`}
          className="mt-4 inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-cream hover:bg-emerald-800"
        >
          Tambah penghuni
        </Link>
      </Shell>
    );
  }

  const t = tenancy.tenant;
  const couple = tenancy.occupant_type === "married_couple";

  // For the action forms: who is acting, today's date, empty rooms, deposit paid.
  const [user, { rooms }, { data: depositRow }, { data: openBills }] = await Promise.all([
    getCurrentUser(),
    listRooms(),
    supabase.from("invoice_overview").select("paid_amount").eq("tenancy_id", tenancy.id).eq("kind", "deposit").maybeSingle(),
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).eq("tenancy_id", tenancy.id).in("status", ["unpaid", "partial"]).order("due_date"),
  ]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  // After a room move the deposit bill sits on the earlier stay; the database
  // checks the real paid amount at move-out, so show the agreed deposit then.
  const depositPaid = depositRow ? Number(depositRow.paid_amount) : tenancy.deposit_amount;

  return (
    <Shell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-semibold text-stone-900">{t.full_name}</p>
          <p className="mt-0.5 text-sm text-stone-600">
            {couple ? `Pasutri, suami: ${tenancy.husband_name}` : "Putri (single)"}
            {t.occupation && `. ${t.occupation}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
        <Link
          href={`/kamar/${room.code}/ubah-penghuni`}
          className="inline-flex min-h-11 items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-emerald-800 ring-1 ring-stone-300 hover:bg-stone-50"
        >
          Ubah data
        </Link>
        <a
          href={`https://wa.me/${t.whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1f7a4d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#186640]"
        >
          WhatsApp {formatWhatsapp(t.whatsapp)}
        </a>
        </div>
      </div>

      <dl className="mt-5 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <Row label={tenancy.status === "booked" ? "Mulai masuk" : "Masuk sejak"} value={formatDate(tenancy.start_date)} />
        <Row label="Jatuh tempo" value={`Setiap tanggal ${Number(tenancy.start_date.slice(8, 10))}`} />
        <Row label="Sewa per bulan" value={rupiah(tenancy.monthly_rate)} />
        {tenancy.intro_rate && (
          <Row label="Harga promo" value={`${rupiah(tenancy.intro_rate)} untuk ${tenancy.intro_months} bulan pertama`} />
        )}
        <Row label="Deposit" value={rupiah(tenancy.deposit_amount)} />
        {t.emergency_contact_name && (
          <Row
            label="Kontak darurat"
            value={t.emergency_contact_name + (t.emergency_contact_phone ? `, ${formatWhatsapp(t.emergency_contact_phone)}` : "")}
          />
        )}
      </dl>

      <OpenBills rows={(openBills ?? []).map(toInvoice)} />

      <Documents tenantId={t.id} />

      <TenancyActions
        code={room.code}
        tenancyId={tenancy.id}
        tenantName={t.full_name}
        status={tenancy.status}
        isOwner={user.profile?.role === "owner"}
        today={today}
        startDate={tenancy.start_date}
        depositPaid={depositPaid}
        emptyRooms={rooms.filter((r) => r.status === "kosong" && r.code !== room.code).map((r) => r.code)}
      />
    </Shell>
  );
}

// Owner only: short-lived links to the private photos.
async function Documents({ tenantId }: { tenantId: string }) {
  const user = await getCurrentUser();
  if (user.profile?.role !== "owner") return null;

  const supabase = await createClient();
  const { data: docs } = await supabase
    .from("tenant_documents")
    .select("id, doc_type, storage_path, verified_at")
    .eq("tenant_id", tenantId)
    .order("uploaded_at");
  if (!docs?.length) return null;

  const { data: signed } = await supabase.storage
    .from("tenant-docs")
    .createSignedUrls(docs.map((d) => d.storage_path), 300);

  return (
    <div className="mt-6 border-t border-stone-200 pt-4">
      <h3 className="text-sm font-semibold text-stone-700">Dokumen</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {docs.map((d, i) => {
          const url = signed?.[i]?.signedUrl;
          return (
            <li key={d.id}>
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-stone-100 px-4 py-2 text-sm text-stone-800 ring-1 ring-stone-200 hover:bg-white">
                  {DOC_LABEL[d.doc_type] ?? d.doc_type}
                  {d.verified_at && <span className="text-emerald-700">✓</span>}
                </a>
              ) : (
                <span className="text-sm text-stone-500">{DOC_LABEL[d.doc_type]}</span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-stone-500">Tautan foto berlaku 5 menit. Muat ulang halaman untuk membuka lagi.</p>
    </div>
  );
}

function OpenBills({ rows }: { rows: InvoiceRow[] }) {
  return (
    <div className="mt-6 border-t border-stone-200 pt-4">
      <h3 className="text-sm font-semibold text-stone-700">Tagihan belum lunas</h3>
      {rows.length === 0 ? (
        <p className="mt-1 text-sm text-stone-600">Tidak ada. Semua tagihan sudah lunas.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/pembayaran/${r.id}`} className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-stone-50 px-3 py-2 ring-1 ring-stone-200 hover:bg-white">
                <span className="min-w-0 text-sm text-stone-800">{invoiceTitle(r)}</span>
                <span className="flex items-center gap-2">
                  <span className={"rounded-full px-2 py-0.5 text-xs font-semibold " + STATUS_CHIP[r.status_label]}>{r.status_label}</span>
                  <span className="text-sm font-semibold tabular-nums text-stone-900">{rupiah(r.remaining)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
      <h2 className="mb-3 text-lg">Penghuni</h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-stone-100 pb-2 sm:block sm:border-0 sm:pb-0">
      <dt className="text-stone-500">{label}</dt>
      <dd className="font-medium text-stone-900 sm:mt-0.5">{value}</dd>
    </div>
  );
}
