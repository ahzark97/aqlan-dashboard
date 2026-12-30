import { getT } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { planHas } from "@/lib/plan";
import { isHouse, defaultTerm } from "@/lib/house";
import { allowedOccupants } from "@/lib/kos-profile";
import { DEFAULT_DOC_RULES, houseDocs, loadDocRules } from "@/lib/doc-rules";
import { named, houseWords } from "@/lib/i18n-shared";
import { rulesText } from "@/lib/contract";
import { formatWhatsapp } from "@/lib/phone";
import { listPayouts, payoutLine } from "@/lib/payout";
import { perTerm } from "@/lib/rent-term";
import { listRooms } from "@/lib/rooms";
import { dayStays, loadDayRates } from "@/lib/relative-stays";
import { createClient } from "@/lib/supabase/server";
import { rupiah } from "@/lib/format";
import { tidyNote } from "@/lib/wa-format";
import { guestRule, listMessages, type FillKey, type SavedMessage } from "@/lib/wa-library";
import { loadTemplates } from "@/lib/templates";
import { TemplatesForm } from "../pengaturan/templates-form";
import { loadPhotosSafe } from "./load-photos";
import { loadSecrets } from "./load-secrets";
import { MessageSender } from "./message-sender";

// Everything a message can say by itself is read from the kos's own data, so
// nothing has to be typed twice. room: opened from a room page.
export async function QuickMessages({ room }: { room?: string }) {
  const supabase = await createClient();
  const id = (a: string) => a; // messages are in Indonesian
  const [{ lang }, house, term, { rooms }, { data: s }, secrets, templates, photos, payouts, { data: items }, { data: people }, docs, daily, dayRates, user, { data: saved, error }] = await Promise.all([
    getT(), isHouse(), defaultTerm(), listRooms(),
    supabase.from("property_settings").select("property_name, property_address, latitude, longitude, kos_types, rate_single, rate_putra, rate_couple, booking_dp_amount, security_deposit_amount, guest_fee_per_night, bank_name, bank_account_number, bank_account_holder, caretaker_name, caretaker_phone, house_rules").maybeSingle(),
    loadSecrets(supabase),
    loadTemplates(supabase),
    loadPhotosSafe(supabase),
    listPayouts(supabase),
    supabase.from("facility_items").select("room_id, type:facility_types!inner(name, name_en)"),
    supabase.from("tenancies").select("id, room:rooms!inner(code, floor), tenant:tenants!inner(full_name, whatsapp)").in("status", ["active", "booked"]),
    loadDocRules(supabase).catch(() => DEFAULT_DOC_RULES),
    dayStays(supabase),
    loadDayRates(supabase),
    getCurrentUser(),
    supabase.from("quick_messages").select("key, audience, title, body, uses, pinned"),
  ]);
  if (error) return null; // until 0079 is in the database
  const types = (s?.kos_types ?? []) as string[];
  const money = (v: unknown) => (v == null || Number(v) === 0 ? "" : rupiah(Number(v)));
  const who = allowedOccupants(types, house);
  const price = { putri: s?.rate_single, putra: s?.rate_putra ?? s?.rate_single, pasutri: s?.rate_couple };
  const prices = who.filter((w) => price[w] != null).map((w) => (who.length > 1 ? `${w} ${money(price[w])}` : money(price[w])));
  const free = rooms.filter((r) => r.status === "kosong" && !daily[r.id]).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  // Keys and meters aren't something to advertise.
  const list = (own: boolean) =>
    [...new Set(((items ?? []) as unknown as { room_id: string | null; type: { name: string } }[]).filter((i) => Boolean(i.room_id) === own).map((i) => named(i.type.name, null, "id")))]
      .filter((n) => !/kunci|meteran|sampah|keset|jendela|ember|gayung|kebersihan|pemadam/i.test(n)).slice(0, 14).map((n) => n.replace(/ \(.*\)/, ""));
  const inRoom = list(true), shared = list(false);
  const ask = (r: string, label: string) => (r === "required" ? label : r === "optional" ? `${label} (kalau ada)` : null);
  const h = houseDocs(docs);
  const couple = !house && who.includes("pasutri");
  const papers = [
    ask(house ? h.ktp : docs.single.ktp_tenant, "KTP"),
    house ? ask(h.husband, "KTP suami") : couple ? ask(docs.couple.ktp_husband, "KTP suami (untuk pasutri)") : null,
    house ? ask(h.proof, "Buku nikah atau KK") : couple ? ask(docs.couple.marriage_proof, "Buku nikah atau KK (untuk pasutri)") : null,
    docs.otherLabel ? ask(docs.single.other, docs.otherLabel) : null,
  ].filter(Boolean);
  const main = s?.bank_name && s.bank_account_number ? `${s.bank_name} ${s.bank_account_number}${s.bank_account_holder ? ` a.n. ${s.bank_account_holder}` : ""}` : null;
  const word = house ? houseWords : id;
  const guest = [
    s?.guest_fee_per_night ? `${money(s.guest_fee_per_night)} per orang per malam` : null,
    dayRates?.one ? `kamar lain ${money(dayRates.one)} per hari${dayRates.two ? ` (berdua ${money(dayRates.two)})` : ""}` : null,
  ].filter(Boolean).join(", ");

  const values: Partial<Record<FillKey, string>> = {
    kos: s?.property_name ?? "",
    alamat: s?.property_address?.trim() ?? "",
    maps: s?.latitude != null && s.longitude != null ? `https://www.google.com/maps?q=${Number(s.latitude)},${Number(s.longitude)}` : "",
    harga: prices.length ? `${prices.join(", ")} ${perTerm(term, id)}` : "",
    kamar_kosong: free.length ? free.map((r) => (house ? r.code : `${r.code} (lantai ${r.floor})`)).join(", ") : "sedang penuh",
    fasilitas: [inRoom.length ? word(`Di kamar: ${inRoom.join(", ")}`) : null, shared.length ? `Bersama: ${shared.join(", ")}` : null].filter(Boolean).join("\n"),
    aturan: tidyNote(rulesText(s?.house_rules, house).trim()),
    aturan_tamu: tidyNote(guestRule(rulesText(s?.house_rules, house))),
    syarat: papers.map((p) => `• ${p}`).join("\n"),
    rekening: [main, ...payouts.map(payoutLine)].filter(Boolean).join("\n"),
    dp: money(s?.booking_dp_amount),
    deposit: money(s?.security_deposit_amount),
    tarif_tamu: guest,
    penjaga: s?.caretaker_name ?? "",
    no_penjaga: s?.caretaker_phone ? formatWhatsapp(s.caretaker_phone) : "",
    kode_gerbang: secrets?.gateCode ?? "",
    grup: secrets?.group ?? "",
  };
  const tenants = ((people ?? []) as unknown as { id: string; room: { code: string; floor: number }; tenant: { full_name: string; whatsapp: string } }[])
    .map((p) => ({ id: p.id, room: p.room.code, floor: Number(p.room.floor), name: p.tenant.full_name, phone: p.tenant.whatsapp }))
    .sort((a, b) => a.room.localeCompare(b.room, undefined, { numeric: true }));
  return (
    <MessageSender
      key={room ?? ""}
      messages={listMessages((saved ?? []) as SavedMessage[], house)}
      values={values}
      tenants={tenants}
      vacant={free.length > 0}
      room={tenants.some((x) => x.room === room) ? room : undefined}
      secrets={secrets}
      photos={photos}
      pro={planHas(user.plan, "pro")}
      house={house}
      buttons={<TemplatesForm saved={templates} />}
      lang={lang}
    />
  );
}
