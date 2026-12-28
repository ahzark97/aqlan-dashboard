import { defaultTerm, isHouse } from "@/lib/house";
import Link from "next/link";
import { NoAccessPage } from "@/components/no-access";
import { PageHeader } from "@/components/page-header";
import { getT, titled } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { NeedsPlan } from "@/components/needs-plan";
import { planHas } from "@/lib/plan";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/invoices";
import { KosForm, type KosDefaults } from "./kos-form";
import { KosCard } from "./kos-card";
import { redirect } from "next/navigation";
import { allowedOccupants, setupFinished } from "@/lib/kos-profile";
import { KosSubtitle, KosTabs } from "./kos-tabs";
import { BankStep, PricesStep, RoomsStep, type FloorRooms, type RoomPrice } from "./wizard-steps";
import { PrepayRulesForm, type PrepayRule } from "../pengaturan/prepay-rules-form";
import { LateFeeForm, type LateFeeRule } from "../pengaturan/late-fee-form";
import { CheckCircle2 } from "lucide-react";

export const generateMetadata = () => titled("Data Kos", "Kos Details");

// The setup guide: 1 kos details, 2 rooms by floor, 3 rent and deposit,
// 4 transfer account. Step 5 (staff invites) waits for multi-owner sign-up.
// Every step can be skipped, revisited from the step bar, or changed later
// in Pengaturan. ?step=1..4 picks the step; ?step=selesai is the finish screen.
type Step = 1 | 2 | 3 | 4 | "selesai";

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ saved?: string; step?: string; kos?: string }> }) {
  const { profile, plan } = await getCurrentUser();
  if (profile?.role !== "owner") return <NoAccessPage title={["Data Kos", "Kos Details"]} />;
  const [{ t, lang }, { saved, step: stepParam, kos: kosParam }] = await Promise.all([getT(), searchParams]);
  const step: Step = stepParam === "selesai" ? "selesai" : (["2", "3", "4"].includes(stepParam ?? "") ? (Number(stepParam) as 2 | 3 | 4) : 1);
  const supabase = await createClient();
  const [{ data }, { data: roomRows }] = await Promise.all([
    supabase
      .from("property_settings")
      .select(
        "property_name, property_address, business_category, kos_types, opening_date, latitude, longitude, logo_path, rate_single, rate_putra, rate_couple, booking_dp_amount, security_deposit_amount, guest_fee_per_night, bank_name, bank_account_number, bank_account_holder",
      )
      .maybeSingle(),
    // What a room has on record decides if it can still be deleted.
    supabase.from("rooms").select("id, code, floor, tenancies(id), facility_items(id), service_jobs(id)"),
  ]);

  // Set up already: tabs about the building; the account lives in Pengaturan.
  const finished = step !== "selesai" && (roomRows?.length ?? 0) > 0 && setupFinished(data);
  if (finished && step === 4) redirect("/pengaturan#s-bank");

  const byFloor = new Map<number, FloorRooms["rooms"]>();
  for (const r of roomRows ?? []) byFloor.set(r.floor, [...(byFloor.get(r.floor) ?? []), { id: r.id, code: r.code, inUse: r.tenancies.length + r.facility_items.length + r.service_jobs.length > 0 }]);
  const floors: FloorRooms[] = [...byFloor.entries()]
    .map(([floor, rooms]) => ({ floor, rooms: rooms.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })) }))
    .sort((a, b) => a.floor - b.floor);
  const roomCount = roomRows?.length ?? 0;

  // Step 3 only: per-room prices and the optional pay-ahead / late-fee rules.
  let roomPrices: RoomPrice[] = [];
  let prepayRules: PrepayRule[] = [];
  let lateFee: LateFeeRule | null = null;
  if (step === 3) {
    const [{ data: rates }, { data: prepayRows }, { data: fee }] = await Promise.all([
      supabase.from("room_rates").select("room_id, rate_single, rate_putra, rate_couple, reason"),
      supabase.from("prepay_rules").select("months, kind, value"),
      supabase.from("property_settings").select("late_fee_kind, late_fee_amount, late_fee_cap, late_fee_since, overdue_grace_days, evict_warn_days").maybeSingle(),
    ]);
    const byRoom = new Map((rates ?? []).map((r) => [r.room_id as string, r]));
    roomPrices = [...(roomRows ?? [])]
      .sort((a, b) => a.floor - b.floor || a.code.localeCompare(b.code, undefined, { numeric: true }))
      .map((r) => {
        const x = byRoom.get(r.id);
        return { id: r.id, code: r.code, floor: r.floor, single: x?.rate_single ?? null, putra: x?.rate_putra ?? null, couple: x?.rate_couple ?? null, reason: x?.reason ?? null };
      });
    prepayRules = (prepayRows ?? []).map((r) => ({ months: Number(r.months), kind: r.kind as PrepayRule["kind"], value: Number(r.value) }));
    lateFee = fee
      ? {
          kind: fee.late_fee_kind as LateFeeRule["kind"],
          amount: Number(fee.late_fee_amount),
          cap: fee.late_fee_cap == null ? null : Number(fee.late_fee_cap),
          since: fee.late_fee_since,
          grace: Number(fee.overdue_grace_days ?? 3),
          warn: Number(fee.evict_warn_days ?? 7),
        }
      : null;
  }

  let logoUrl: string | null = null;
  if (data?.logo_path) {
    const { data: signed } = await supabase.storage.from("kos-logo").createSignedUrl(data.logo_path, 60 * 60);
    logoUrl = signed?.signedUrl ?? null;
  }

  const defaults: KosDefaults = {
    name: data?.property_name ?? "",
    address: data?.property_address ?? "",
    category: data?.business_category ?? "kos",
    locked: Boolean(data?.property_address), // the address is filled in by the first save
    types: (data?.kos_types ?? []) as KosDefaults["types"],
    opening: data?.opening_date ?? "",
    coords: data?.latitude != null && data?.longitude != null ? `${Number(data.latitude)}, ${Number(data.longitude)}` : "",
    logoUrl,
  };

  const house = await isHouse();
  const bankDone = Boolean(data?.bank_name && data?.bank_account_number && data?.bank_account_holder);
  const steps: { label: string; done: boolean; href?: string }[] = [
    { label: t("Data kos", "Kos details"), done: Boolean(data?.property_address && (data?.kos_types ?? []).length > 0) },
    { label: house ? t("Rumah per blok", "Houses by block") : t("Kamar per lantai", "Rooms by floor"), done: roomCount > 0 },
    { label: t("Harga sewa dan deposit", "Rent and deposit"), done: data?.rate_single != null || data?.rate_couple != null },
    { label: t("Rekening transfer", "Transfer account"), done: bankDone },
    { label: t("Staf (opsional)", "Staff (optional)"), done: false, href: "/setup/staf" },
  ];
  const current = step === "selesai" ? 5 : step;
  const subtitles: Record<string, [string, string]> = {
    1: ["Langkah 1 dari 4 · kenalan dulu dengan kos Anda", "Step 1 of 4 · let's meet your kos"],
    2: house ? ["Langkah 2 dari 4 · deretan rumah", "Step 2 of 4 · your street"] : ["Langkah 2 dari 4 · kamar per lantai", "Step 2 of 4 · rooms by floor"],
    3: ["Langkah 3 dari 4 · harga sewa dan deposit", "Step 3 of 4 · rent and deposit"],
    4: ["Langkah 4 dari 4 · rekening transfer", "Step 4 of 4 · transfer account"],
    selesai: ["Selesai", "Done"],
  };
  const sub = subtitles[String(step)];
  const card = "rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-7";

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader pic="home" title={t("Data Kos", "Kos Details")} subtitle={finished ? <KosSubtitle t={t} /> : t(sub[0], sub[1])} />

      {finished ? <KosTabs t={t} on={step === 2 ? "kamar" : step === 3 ? "harga" : "kos"} /> : <ol className="grid grid-cols-5 gap-1.5" aria-label={t("Langkah setup", "Setup steps")}>
        {steps.map((s, i) => {
          const n = i + 1;
          const here = n === current;
          const bar = here ? "bg-gold-500" : s.done ? "bg-emerald-600" : "bg-stone-200";
          const inner = (
            <>
              <span className={"block h-1.5 rounded-full " + bar} />
              <span className={"mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-semibold leading-tight " + (here ? "text-stone-900" : "text-stone-600")}>
                {s.done && !here ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" role="img" aria-label={t("sudah diisi", "filled in")} />
                ) : (
                  <span className={"grid h-4 w-4 shrink-0 place-items-center rounded-full text-[0.625rem] " + (here ? "bg-gold-500 text-on-gold" : "bg-stone-200 text-stone-700")}>{n}</span>
                )}
                {s.label}
              </span>
            </>
          );
          return (
            <li key={s.label} aria-current={here ? "step" : undefined}>
              <Link href={s.href ?? `/setup?step=${n}`} className="block min-h-11 rounded-lg py-1 hover:bg-stone-100/60">
                {inner}
              </Link>
            </li>
          );
        })}
      </ol>}

      {finished && kosParam === "saved" && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          {t("Tersimpan.", "Saved.")}
        </p>
      )}

      {step === 2 ? (
        <section className={card}>
          {!finished && kosParam === "saved" && (
            <p role="status" className="mb-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 motion-safe:animate-[kos-pop_400ms_cubic-bezier(.2,1.4,.4,1)_both]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              {t(`Data ${defaults.name || "kos"} tersimpan! Sekarang, kamarnya.`, `${defaults.name || "Kos"} details saved! Now, the rooms.`)}
            </p>
          )}
          <h2 className="text-lg">{house ? t("Berapa rumah di tiap blok?", "How many houses in each block?") : t("Berapa kamar di tiap lantai?", "How many rooms on each floor?")}</h2>
          <p className="mt-1 text-sm text-stone-600">
            {house ? t("Pakai − dan + untuk jumlah rumahnya. Ketuk rumah untuk ganti nama atau hapus.", "Use − and + to set the number of houses. Tap a house to rename or delete it.") : t(
              "Pakai − dan + untuk jumlah kamarnya. Ketuk pintu untuk ganti kode atau hapus kamar.",
              "Use − and + to set the number of rooms. Tap a door to change its code or delete the room.",
            )}
          </p>
          <div className="mt-6">
            <RoomsStep floors={floors} kosName={defaults.name} finished={finished} />
          </div>
        </section>
      ) : step === 3 ? (
        <section className={card}>
          <h2 className="text-lg">{finished ? (house ? t("Harga per rumah", "Price per house") : t("Kamar dengan harga beda", "Rooms with a different price")) : t("Harga sewa dan deposit", "Rent and deposit")}</h2>
          <p className="mt-1 text-sm text-stone-600" hidden={finished}>
            {house ? t("Dipakai saat penyewa baru masuk dan di tagihan tiap masa sewa.", "Used when a new tenant moves in and on the bill for each rent period.") : t("Dipakai saat penghuni baru masuk dan di tagihan bulanan.", "Used when a new tenant moves in and on monthly bills.")}
          </p>
          <div className="mt-6">
            <PricesStep
              finished={finished}
              values={{
                occupants: allowedOccupants(data?.kos_types ?? [], house),
                rentMonths: house && (data?.rate_single != null) ? await defaultTerm() : null,
                rateSingle: data?.rate_single ?? null,
                ratePutra: data?.rate_putra ?? null,
                rateCouple: data?.rate_couple ?? null,
                bookingDp: data?.booking_dp_amount ?? null,
                deposit: data?.security_deposit_amount ?? null,
                guestFee: data?.guest_fee_per_night ?? null,
              }}
              rooms={roomPrices}
              extras={
                <>
                  <PrepayRulesForm rules={prepayRules} house={house} />
                  {lateFee && (planHas(plan, "pro") ? <LateFeeForm rule={lateFee} /> : <NeedsPlan what={["Denda telat", "Late fees"]} about={["Denda mengikuti aturan Anda dan ditagih sekali ketuk.", "Fees follow your own rule and are charged in one tap."]} />)}
                </>
              }
            />
          </div>
        </section>
      ) : step === 4 ? (
        <section className={card}>
          <h2 className="text-lg">{t("Ke rekening mana penghuni transfer?", "Which account do tenants transfer to?")}</h2>
          <p className="mt-1 text-sm text-stone-600">
            {t("Muncul di pesan tagihan dan pengingat WhatsApp.", "Shown in WhatsApp bills and reminders.")}
          </p>
          <div className="mt-6">
            <BankStep
              kosName={defaults.name}
              values={{ bank: data?.bank_name ?? "", number: data?.bank_account_number ?? "", holder: data?.bank_account_holder ?? "" }}
            />
          </div>
        </section>
      ) : step === "selesai" ? (
        <section className={card + " space-y-4"}>
          <h2 className="text-2xl text-emerald-800 sm:text-3xl">{t("Setup selesai!", "Setup done!")}</h2>
          <ul className="space-y-1.5 text-stone-700">
            <li>✓ {house ? t(`${roomCount} rumah di ${floors.length} blok`, `${roomCount} house${roomCount === 1 ? "" : "s"} in ${floors.length} block${floors.length === 1 ? "" : "s"}`) : t(`${roomCount} kamar di ${floors.length} lantai`, `${roomCount} rooms on ${floors.length} floor${floors.length === 1 ? "" : "s"}`)}</li>
            <li>✓ {t("Harga sewa dan deposit tersimpan", "Rent and deposit saved")}</li>
            <li>✓ {bankDone ? `${data?.bank_name} ${data?.bank_account_number} a.n. ${data?.bank_account_holder}` : t("Rekening belum diisi", "No account yet")}</li>
          </ul>
          <p className="text-sm text-stone-600">
            {t("Semua bisa diubah lagi dari Data Kos kapan saja.", "Everything can be changed again from Kos Details any time.")}
          </p>
          {plan?.waiting && <p className="text-stone-700">{t("Berikutnya, undang staf kalau ada. Setelah itu tinggal menunggu: kami kabari lewat email saat akses dibuka.", "Next, invite staff if you have any. Then just wait: we'll email you when access opens.")}</p>}
          {plan?.waiting ? <div className="flex flex-wrap gap-2">
            <Link href="/setup/staf" className="key key-teal key-small inline-flex min-h-11 items-center rounded-xl px-5 font-semibold">{t("Undang staf", "Invite staff")}</Link>
            <Link href="/" className="key key-plain key-small inline-flex min-h-11 items-center rounded-xl px-5 font-semibold">{t("Selesai", "Done")}</Link>
          </div> : <div className="flex flex-wrap gap-2">
            <Link href="/kamar" className="key key-teal key-small inline-flex min-h-11 items-center rounded-xl px-5 font-semibold">
              {t("Lihat kamar", "See rooms")}
            </Link>
            <Link href="/" className="key key-plain key-small inline-flex min-h-11 items-center rounded-xl px-5 font-semibold">
              {t("Ke Dashboard", "Go to Dashboard")}
            </Link>
          </div>}
        </section>
      ) : saved ? (
        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center">
          <div className="space-y-4">
            <h2 className="text-2xl text-emerald-800 sm:text-3xl">{t("Kartu kos jadi!", "Your kos card is ready!")}</h2>
            <p className="text-stone-700">
              {t(
                "Semua data ini bisa diubah kapan saja dari Data Kos.",
                "You can change all of this any time from Kos Details.",
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/setup?step=2" className="key key-teal key-small inline-flex min-h-11 items-center rounded-xl px-5 font-semibold">
                {house ? t("Lanjut: deretan rumah", "Next: your street") : t("Lanjut: kamar per lantai", "Next: rooms by floor")}
              </Link>
              <Link href="/setup?step=1" className="key key-plain key-small inline-flex min-h-11 items-center rounded-xl px-5 font-semibold">
                {t("Ubah data kos", "Edit kos details")}
              </Link>
            </div>
          </div>
          <div className="motion-safe:animate-[kos-pop_500ms_cubic-bezier(.2,1.4,.4,1)_both]">
            <KosCard
              lang={lang}
              today={todayJakarta()}
              data={{
                name: defaults.name,
                address: defaults.address,
                category: defaults.category,
                types: defaults.types,
                opening: defaults.opening,
                coords: data?.latitude != null && data?.longitude != null ? { lat: Number(data.latitude), lng: Number(data.longitude) } : null,
                logoUrl,
              }}
            />
          </div>
        </section>
      ) : (
        <section className={card}>
          <h2 className="text-lg">{finished ? t("Data kos", "Kos details") : t("Halo! Ceritakan sedikit tentang kos Anda", "Hi! Tell us a little about your kos")}</h2>
          <p className="mt-1 text-sm text-stone-600">
            {t(
              "Isinya langsung jadi kartu kos. Nama kos muncul di pesan WhatsApp dan laporan; jenis penghuni menentukan siapa yang bisa didaftarkan.",
              "What you type becomes your kos card right away. The kos name appears in WhatsApp messages and reports; tenant types decide who can be registered.",
            )}
          </p>
          <div className="mt-6">
            <KosForm defaults={defaults} today={todayJakarta()} finished={finished} />
          </div>
        </section>
      )}
    </div>
  );
}
