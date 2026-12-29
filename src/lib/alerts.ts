import "server-only";
import { formatDate, rupiah } from "@/lib/format";
import { houseWords } from "@/lib/i18n-shared";
import { esc, kozinMail, list, small, P } from "@/lib/email-look";
import { conditionLabel, type Condition } from "@/lib/facilities";
import { invoiceTitle, type InvoiceRow } from "@/lib/invoices";
import { methodName } from "@/lib/pay-methods";

// Slice 9: the daily email of late rent, late and upcoming operating costs, and repairs.
// The email is in Indonesian: it goes to the owners, like the WhatsApp texts.

export type Digest = {
  property?: string;
  kos: string;
  category?: "kos" | "kontrakan"; // since 0071
  emails: string[];
  grace: number;
  today: string;
  rent: {
    id: string;
    room: string;
    tenant: string;
    kind: string;
    period_start: string | null;
    period_end: string | null;
    description: string | null;
    remaining: number;
    due_date: string;
    days_late: number;
  }[];
  bills: { description: string; amount: number | null; due_date: string }[];
  tomorrow?: { description: string; amount: number | null; due_date: string }[];
  // new = broken since the last daily email; older ones are only listed along.
  repairs?: { item: string; room: string | null; condition: Condition; note: string | null; new: boolean }[];
  docs?: { tenant: string; room: string | null; files: number; purge_on: string }[];
};

const KIND: Record<string, string> = { rent: "Sewa", deposit: "Deposit", guest_fee: "Biaya tamu", other: "Lainnya", late_fee: "Denda", service: "Layanan", monthly_fee: "Biaya bulanan" };

function rentTitle(r: Digest["rent"][number]): string {
  if (r.kind === "rent" && r.period_start && r.period_end) {
    return `Sewa ${formatDate(r.period_start)} – ${formatDate(r.period_end)}`;
  }
  const kind = KIND[r.kind] ?? "Tagihan";
  if (r.kind === "late_fee" && r.description) return r.description;
  return r.description ? `${kind}: ${r.description}` : kind;
}

export function renderAlert(d: Digest, opts: { test?: boolean; appUrl?: string } = {}) {
  const mail = render(d, opts);
  if (d.category !== "kontrakan") return mail;
  return { ...mail, subject: houseWords(mail.subject), text: houseWords(mail.text), html: houseWords(mail.html) };
}

function render(d: Digest, opts: { test?: boolean; appUrl?: string }) {
  const rentTotal = d.rent.reduce((s, r) => s + Number(r.remaining), 0);
  const docs = d.docs ?? [];
  const tomorrow = d.tomorrow ?? [];
  const repairs = d.repairs ?? [];
  const broke = repairs.filter((r) => r.new).length;
  const count = d.rent.length + d.bills.length + docs.length + tomorrow.length + broke;
  const parts = [
    d.rent.length && `${d.rent.length} tunggakan sewa`,
    d.bills.length && `${d.bills.length} biaya operasional telat`,
    tomorrow.length && `${tomorrow.length} biaya jatuh tempo besok`,
    broke && `${broke} barang baru rusak`,
    docs.length && `foto KTP ${docs.length} penghuni lama akan dihapus`,
  ].filter(Boolean);
  const subject =
    (opts.test ? "[Tes] " : "") +
    (count
      ? `${d.kos}: ${parts.join(", ")}`
      : `${d.kos}: tidak ada yang perlu diurus hari ini`);

  const rentLines = d.rent.map(
    (r) => `- Kamar ${r.room} · ${r.tenant}: ${rupiah(Number(r.remaining))}, telat ${r.days_late} hari (${rentTitle(r)})`,
  );
  const billLines = d.bills.map(
    (b) => `- ${b.description}: ${b.amount == null ? "nominal belum diisi" : rupiah(Number(b.amount))}, jatuh tempo ${formatDate(b.due_date)}`,
  );
  const money = (b: { amount: number | null }) => (b.amount == null ? "nominal belum diisi" : rupiah(Number(b.amount)));
  const place = (r: { room: string | null }) => (r.room ? `Kamar ${r.room}` : "Area bersama");
  const state = (r: NonNullable<Digest["repairs"]>[number]) => [conditionLabel(r.condition), r.note].filter(Boolean).join(", ");
  const page = d.rent.length ? "/pembayaran" : "/";
  const text = [
    `Peringatan harian ${d.kos}, ${formatDate(d.today)}`,
    "",
    d.rent.length ? `Tagihan penghuni yang telat (total ${rupiah(rentTotal)}):` : "Tidak ada sewa yang telat.",
    ...rentLines,
    ...(d.bills.length ? ["", "Biaya operasional lewat jatuh tempo:", ...billLines] : []),
    ...(tomorrow.length ? ["", "Biaya operasional jatuh tempo besok:", ...tomorrow.map((b) => `- ${b.description}: ${money(b)}`)] : []),
    ...(repairs.length ? ["", "Perlu diperbaiki:", ...repairs.map((r) => `- ${place(r)} · ${r.item}: ${state(r)}${r.new ? " (baru)" : ""}`)] : []),
    ...(docs.length
      ? ["", "Foto KTP penghuni lama yang akan dihapus (3 bulan setelah keluar):", ...docs.map((x) => `- Kamar ${x.room ?? "-"} · ${x.tenant}: ${x.files} foto, ${formatDate(x.purge_on)}`)]
      : []),
    "",
    opts.appUrl ? `Buka Kozin: ${opts.appUrl}${page}` : "Buka Kozin untuk mengirim pengingat WhatsApp.",
  ].join("\n");

  const html = kozinMail({
    wide: true,
    pic: count ? "bills" : "shield",
    title: esc(d.kos),
    preview: esc(count ? parts.join(", ") : "Tidak ada yang perlu diurus hari ini"),
    body: [
      P(`${opts.test ? "Email tes. " : ""}${count + repairs.length ? "Yang perlu diurus" : "Tidak ada yang perlu diurus"}, ${esc(formatDate(d.today))}`),
      d.rent.length
        ? list(
            `Tagihan penghuni yang telat: ${esc(rupiah(rentTotal))}`,
            d.rent.map((r) => [`<b style="white-space:nowrap">${esc(r.room)}</b>`, `${esc(r.tenant)}<br>${small(`${esc(rentTitle(r))}, telat ${r.days_late} hari`)}`, esc(rupiah(Number(r.remaining)))]),
          )
        : list("Tidak ada sewa yang telat", []),
      d.bills.length
        ? list("Biaya operasional lewat jatuh tempo", d.bills.map((b) => [`${esc(b.description)}<br>${small(`jatuh tempo ${esc(formatDate(b.due_date))}`)}`, b.amount == null ? "belum diisi" : esc(rupiah(Number(b.amount)))]))
        : "",
      tomorrow.length ? list("Biaya operasional jatuh tempo besok", tomorrow.map((b) => [esc(b.description), esc(money(b))])) : "",
      repairs.length ? list("Perlu diperbaiki", repairs.map((r) => [`<b>${esc(r.item)}</b><br>${small(esc(state(r)))}`, `${esc(place(r))}${r.new ? `<br>${small("baru", "#b91c1c")}` : ""}`])) : "",
      docs.length
        ? list(
            "Foto KTP penghuni lama akan dihapus",
            docs.map((x) => [`<b style="white-space:nowrap">${esc(x.room ?? "-")}</b>`, `${esc(x.tenant)}<br>${small(`${x.files} foto`)}`, esc(formatDate(x.purge_on))]),
            "Otomatis 3 bulan setelah keluar, saat pemilik membuka Kozin. Unduh dulu jika masih perlu.",
          )
        : "",
    ].join(""),
    button: opts.appUrl ? { label: d.rent.length ? "Buka Tagihan" : "Buka Kozin", href: esc(opts.appUrl) + page } : undefined,
    foot: "Dikirim otomatis oleh Kozin, hanya kalau ada yang perlu diurus.<br>Ubah penerima atau matikan di menu Pesan &amp; email.",
  });

  return { subject, text, html, count };
}

// The evening recap (migration 0079): what happened today, and who comes or
// goes tomorrow. One email instead of one per payment.
type Who = { room: string; tenant: string };
export type Recap = {
  property: string;
  kos: string;
  category?: "kos" | "kontrakan";
  today: string;
  emails: string[];
  payments: (Who & Pick<InvoiceRow, "kind" | "period_start" | "period_end" | "description"> & { amount: number; method: string; method_label: string | null; left: number })[];
  reports: { room: string | null; title: string; kind: string; done: boolean }[];
  broken: { room: string | null; item: string; condition: Condition; note: string | null }[];
  late?: (Who & { left: number; days: number })[]; // since 0083
  day_rents?: (Who & { days: number; start: string; amount: number; method: string })[]; // since 0097
  arrivals: Who[];
  leaving: (Who & { deposit: number })[];
};

export function renderRecap(d: Recap, appUrl?: string) {
  const total = d.payments.reduce((s, p) => s + Number(p.amount), 0);
  const trouble = d.reports.length + d.broken.length;
  // Rooms by the day for the public: paid when recorded, so always new money.
  const daily = d.day_rents ?? [];
  const dailyTotal = daily.reduce((s, x) => s + Number(x.amount), 0);
  const stayed = (x: (typeof daily)[number]) => `${x.days} hari mulai ${formatDate(x.start)}, ${methodName(x.method, null, (id) => id)}, lunas`;
  const count = d.payments.length + daily.length + trouble + d.arrivals.length + d.leaving.length;
  const parts = [
    d.payments.length && `${d.payments.length} pembayaran`,
    daily.length && `${daily.length} sewa harian`,
    trouble && `${trouble} kerusakan`,
    d.arrivals.length && `${d.arrivals.length} check-in besok`,
    d.leaving.length && `${d.leaving.length} keluar besok`,
  ].filter(Boolean).join(", ");
  // Still unpaid: listed along, but no reason to send by itself (the morning email does that).
  const late = d.late ?? [];
  const lateTotal = late.reduce((s, x) => s + Number(x.left), 0);
  const place = (room: string | null) => (room ? `Kamar ${room}` : "Area bersama");
  const paid = (p: Recap["payments"][number]) => `${invoiceTitle(p)}, ${methodName(p.method, p.method_label, (id) => id)}, ${Number(p.left) > 0 ? `kurang ${rupiah(Number(p.left))}` : "lunas"}`;
  const wrong = [
    ...d.reports.map((r) => ({ what: r.title, where: place(r.room), how: r.done ? "Laporan penghuni, sudah selesai" : "Laporan penghuni" })),
    ...d.broken.map((b) => ({ what: b.item, where: place(b.room), how: [conditionLabel(b.condition), b.note].filter(Boolean).join(", ") })),
  ];
  const back = (l: Recap["leaving"][number]) => (Number(l.deposit) > 0 ? `deposit ${rupiah(Number(l.deposit))}` : "tanpa deposit");
  const page = d.payments.length || daily.length ? "/pembayaran?tab=riwayat" : trouble ? "/tugas" : "/kamar";
  const subject = `${d.kos}: ${parts || "tidak ada yang baru hari ini"}`;
  const text = [
    `Rekap malam ${d.kos}, ${formatDate(d.today)}`,
    ...(d.arrivals.length ? ["", "Check-in besok, siapkan kamar dan kuncinya:", ...d.arrivals.map((a) => `- Kamar ${a.room} · ${a.tenant}`)] : []),
    ...(d.leaving.length ? ["", "Keluar besok, cek kamar dan ambil kuncinya:", ...d.leaving.map((l) => `- Kamar ${l.room} · ${l.tenant} (${back(l)})`)] : []),
    ...(d.payments.length ? ["", `Pembayaran masuk (total ${rupiah(total)}):`, ...d.payments.map((p) => `- Kamar ${p.room} · ${p.tenant}: ${rupiah(Number(p.amount))} (${paid(p)})`)] : []),
    ...(daily.length ? ["", `Sewa harian masuk (total ${rupiah(dailyTotal)}):`, ...daily.map((x) => `- Kamar ${x.room} · ${x.tenant}: ${rupiah(Number(x.amount))} (${stayed(x)})`)] : []),
    ...(late.length ? ["", `Masih belum dibayar (total ${rupiah(lateTotal)}):`, ...late.map((x) => `- Kamar ${x.room} · ${x.tenant}: ${rupiah(Number(x.left))}, telat ${x.days} hari`)] : []),
    ...(wrong.length ? ["", "Kerusakan yang masuk hari ini:", ...wrong.map((w) => `- ${w.where} · ${w.what}: ${w.how}`)] : []),
    ...(appUrl ? ["", `Buka Kozin: ${appUrl}${page}`] : []),
  ].join("\n");
  const who = (w: Who, note: string): [string, string] => [`<b style="white-space:nowrap">${esc(w.room)}</b>`, `${esc(w.tenant)}<br>${small(esc(note))}`];
  const html = kozinMail({
    wide: true,
    pic: d.arrivals.length || d.leaving.length ? "door" : d.payments.length || daily.length ? "receipt" : "bills",
    title: esc(d.kos),
    preview: esc(parts),
    body: [
      P(`Rekap malam, ${esc(formatDate(d.today))}`),
      d.arrivals.length ? list("Check-in besok", d.arrivals.map((a) => [...who(a, "Siapkan kamar dan kuncinya"), ""])) : "",
      d.leaving.length ? list("Keluar besok", d.leaving.map((l) => [...who(l, `Cek kamar dan ambil kuncinya, ${back(l)}`), ""])) : "",
      d.payments.length ? list(`Pembayaran masuk: ${esc(rupiah(total))}`, d.payments.map((p) => [...who(p, paid(p)), esc(rupiah(Number(p.amount)))])) : "",
      daily.length ? list(`Sewa harian masuk: ${esc(rupiah(dailyTotal))}`, daily.map((x) => [...who(x, stayed(x)), esc(rupiah(Number(x.amount)))])) : "",
      late.length ? list(`Masih belum dibayar: ${esc(rupiah(lateTotal))}`, late.map((x) => [...who(x, `telat ${x.days} hari`), esc(rupiah(Number(x.left)))])) : "",
      wrong.length ? list("Kerusakan yang masuk hari ini", wrong.map((w) => [`<b>${esc(w.what)}</b><br>${small(esc(w.how))}`, esc(w.where)])) : "",
    ].join(""),
    button: appUrl ? { label: "Buka Kozin", href: esc(appUrl) + page } : undefined,
    foot: "Dikirim sekali sehari oleh Kozin, hanya kalau ada yang baru.<br>Ubah jam atau matikan di menu Pesan &amp; email.",
  });
  const house = d.category === "kontrakan" ? houseWords : (s: string) => s;
  return { subject: house(subject), text: house(text), html: house(html), count };
}

// Which environment values are still missing, by name (never the values).
export function emailSetupMissing(): string[] {
  return ["RESEND_API_KEY", "ALERT_SECRET"].filter((k) => !process.env[k]);
}

export async function sendEmail(
  to: string[],
  mail: { subject: string; text: string; html: string; replyTo?: string },
): Promise<string | null> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return "RESEND_API_KEY belum diisi.";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      // Until the domain is verified in Resend, only onboarding@resend.dev
      // works, and only to the Resend account's own email address.
      from: process.env.ALERT_FROM || "Kozin <onboarding@resend.dev>",
      to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
    }),
  });
  if (res.ok) return null;
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  return body?.message ?? `Resend menolak (HTTP ${res.status}).`;
}
