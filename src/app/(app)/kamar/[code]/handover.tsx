import { ClipboardCheck } from "lucide-react";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import { HandoverForm, type HandoverRow } from "./handover-form";

const USUAL = ["Dinding dan cat", "Pintu dan kunci", "Jendela", "Lampu dan stopkontak", "Keran dan pipa air", "Kamar mandi", "Atap dan plafon", "Halaman"];

// Kontrakan: the house's condition when the tenant got the keys and when they
// gave them back, side by side.
export async function Handover({ code, tenancyId }: { code: string; tenancyId: string }) {
  const [{ t, lang }, supabase] = await Promise.all([getT(), createClient()]);
  const COLUMNS = "moment, done_on, items, power_meter, water_meter, keys, note";
  const [{ data, error }, { data: last }] = await Promise.all([
    supabase.from("handovers").select(COLUMNS).eq("tenancy_id", tenancyId),
    // The list this owner used last time, so their own points come back.
    supabase.from("handovers").select("items").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (error) return null;
  const rows = (data ?? []) as unknown as HandoverRow[];
  const at = (m: "in" | "out") => rows.find((r) => r.moment === m) ?? null;
  const names = (at("in")?.items ?? (last?.items as HandoverRow["items"] | undefined))?.map((i) => i.name) ?? USUAL;
  const before = new Map(at("in")?.items.map((i) => [i.name, i]) ?? []);
  return (
    <div className="mt-6 border-t border-stone-200 pt-5" id="serah-terima">
      <h3 className="flex items-center gap-2 text-base text-stone-900"><ClipboardCheck className="h-4 w-4 text-stone-500" aria-hidden="true" />{t("Serah terima rumah", "House handover")}</h3>
      <p className="mt-1 text-sm text-stone-600">{t("Catat kondisi, meteran, dan kunci saat masuk dan keluar, supaya jelas mana yang rusak setelahnya.", "Note the condition, meters and keys at move-in and move-out, so later damage is clear.")}</p>
      {rows.length > 0 && (
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {(["in", "out"] as const).map((m) => {
            const r = at(m);
            if (!r) return null;
            const bad = r.items.filter((i) => !i.ok);
            const fresh = m === "out" ? bad.filter((i) => before.get(i.name)?.ok) : [];
            return (
              <div key={m} className="rounded-xl p-3 ring-1 ring-stone-200">
                <dt className="font-semibold text-stone-900">{m === "in" ? t("Saat masuk", "Move-in") : t("Saat keluar", "Move-out")}, {formatDate(r.done_on, lang)}</dt>
                <dd className="mt-1 space-y-0.5 text-stone-700">
                  <p className={bad.length ? "text-gold-700" : "text-emerald-800"}>{bad.length ? bad.map((i) => i.name + (i.note ? ` (${i.note})` : "")).join(", ") : t("Semua baik", "All good")}</p>
                  {fresh.length > 0 && <p className="font-medium text-red-700">{t(`Baru rusak selama disewa: ${fresh.map((i) => i.name).join(", ")}`, `Damaged during the stay: ${fresh.map((i) => i.name).join(", ")}`)}</p>}
                  <p>{[r.power_meter && t(`Listrik ${r.power_meter}`, `Power ${r.power_meter}`), r.water_meter && t(`Air ${r.water_meter}`, `Water ${r.water_meter}`), r.keys !== null && t(`${r.keys} kunci`, `${r.keys} key${r.keys === 1 ? "" : "s"}`)].filter(Boolean).join(" · ")}</p>
                  {r.note && <p>{r.note}</p>}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      <HandoverForm code={code} tenancyId={tenancyId} names={names} saved={{ in: at("in"), out: at("out") }} today={todayJakarta()} />
    </div>
  );
}
