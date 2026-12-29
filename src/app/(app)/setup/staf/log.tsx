import { Panel } from "@/components/ledger";
import { rupiah } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

type Row = { id: number; at: string; who_name: string; about: "tenants" | "tenancies" | "payments" | "expenses"; what: "add" | "change" | "delete"; label: string; amount: number | null; fields: string[] };

// The parts of a record, in words. Anything not named here isn't shown.
const PART: Record<string, [string, string]> = {
  full_name: ["nama", "name"], whatsapp: ["WhatsApp", "WhatsApp"], occupation: ["pekerjaan", "job"], emergency_contact_name: ["kontak darurat", "emergency contact"], emergency_contact_phone: ["kontak darurat", "emergency contact"],
  notes: ["catatan", "notes"], end_date: ["rencana keluar", "leaving date"], status: ["status", "status"], husband_name: ["nama suami", "husband's name"], household: ["jumlah orang", "people"],
  amount: ["nominal", "amount"], due_date: ["jatuh tempo", "due date"], paid_on: ["tanggal bayar", "paid date"], proof_path: ["struk", "receipt"], description: ["nama biaya", "cost name"],
};

// What staff changed, newest first. Only the owner can read it.
export async function StaffLog() {
  const [{ t, lang }, supabase] = await Promise.all([getT(), createClient()]);
  const { data } = await supabase.from("staff_log").select("id, at, who_name, about, what, label, amount, fields").order("at", { ascending: false }).limit(30);
  if (!data?.length) return null; // also until 0087 is in the database
  const when = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const about = { tenants: ["penghuni", "tenant"], tenancies: ["masa sewa", "stay"], payments: ["pembayaran", "payment"], expenses: ["biaya", "cost"] } as const;
  const verb = { add: ["menambah", "added"], change: ["mengubah", "changed"], delete: ["menghapus", "deleted"] } as const;
  return (
    <Panel title={t("Riwayat perubahan staf", "What staff changed")} id="riwayat-staf">
      <details>
        <summary className="key key-plain key-small m-4 inline-flex min-h-11 cursor-pointer list-none items-center rounded-lg px-4 text-sm font-semibold">{t(`Lihat ${data.length} terakhir`, `See the last ${data.length}`)}</summary>
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {(data as Row[]).map((r) => {
            const parts = [...new Set(r.fields.filter((f) => f in PART).map((f) => t(...PART[f])))];
            return (
              <li key={r.id} className="px-4 py-3 text-sm sm:px-5">
                <span className="font-semibold text-stone-900">{r.who_name}</span> {t(verb[r.what][0], verb[r.what][1])} {t(about[r.about][0], about[r.about][1])} <span className="font-medium">{r.label}</span>
                {r.amount !== null && `, ${rupiah(r.amount)}`}{parts.length > 0 && `: ${parts.join(", ")}`}
                <span className="block text-xs text-stone-600">{when.format(new Date(r.at))}</span>
              </li>
            );
          })}
        </ul>
      </details>
    </Panel>
  );
}
