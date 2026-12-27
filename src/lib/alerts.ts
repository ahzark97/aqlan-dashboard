import "server-only";
import { formatDate, rupiah } from "@/lib/format";
import { houseWords } from "@/lib/i18n-shared";
import { conditionLabel, type Condition } from "@/lib/facilities";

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

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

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
    d.rent.length ? `Sewa telat lebih dari ${d.grace} hari (total ${rupiah(rentTotal)}):` : "Tidak ada sewa yang telat.",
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

  const row = (cells: string[]) =>
    `<tr>${cells.map((c, i) => `<td style="padding:8px 10px;border-bottom:1px solid #e7e5e4;${i === cells.length - 1 ? "text-align:right;white-space:nowrap;font-weight:700" : ""}">${c}</td>`).join("")}</tr>`;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f0e5;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<div style="max-width:560px;margin:0 auto;padding:24px">
  <p style="margin:0 0 4px;font-size:13px;color:#865c22;font-weight:700">Kozin${opts.test ? " · email tes" : ""}</p>
  <h1 style="margin:0 0 16px;font-size:20px;color:#0e4b50">Peringatan harian ${esc(d.kos)}</h1>
  <p style="margin:0 0 16px;font-size:14px;color:#57534e">${esc(formatDate(d.today))}</p>
  <div style="background:#fff;border-radius:16px;padding:16px;margin-bottom:16px">
    <h2 style="margin:0 0 8px;font-size:15px">${d.rent.length ? `Sewa telat lebih dari ${d.grace} hari · ${esc(rupiah(rentTotal))}` : "Tidak ada sewa yang telat"}</h2>
    ${
      d.rent.length
        ? `<table style="width:100%;border-collapse:collapse;font-size:14px">${d.rent
            .map((r) =>
              row([
                `<b>${esc(r.room)}</b>`,
                `${esc(r.tenant)}<br><span style="color:#78716c;font-size:12px">${esc(rentTitle(r))} · telat ${r.days_late} hari</span>`,
                esc(rupiah(Number(r.remaining))),
              ]),
            )
            .join("")}</table>`
        : ""
    }
  </div>
  ${
    d.bills.length
      ? `<div style="background:#fff;border-radius:16px;padding:16px;margin-bottom:16px">
    <h2 style="margin:0 0 8px;font-size:15px">Biaya operasional lewat jatuh tempo</h2>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${d.bills
      .map((b) =>
        row([
          `${esc(b.description)}<br><span style="color:#78716c;font-size:12px">jatuh tempo ${esc(formatDate(b.due_date))}</span>`,
          b.amount == null ? "belum diisi" : esc(rupiah(Number(b.amount))),
        ]),
      )
      .join("")}</table>
  </div>`
      : ""
  }
  ${
    tomorrow.length
      ? `<div style="background:#fff;border-radius:16px;padding:16px;margin-bottom:16px">
    <h2 style="margin:0 0 8px;font-size:15px">Biaya operasional jatuh tempo besok</h2>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${tomorrow.map((b) => row([esc(b.description), esc(money(b))])).join("")}</table>
  </div>`
      : ""
  }
  ${
    repairs.length
      ? `<div style="background:#fff;border-radius:16px;padding:16px;margin-bottom:16px">
    <h2 style="margin:0 0 8px;font-size:15px">Perlu diperbaiki</h2>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${repairs
      .map((r) => row([`<b>${esc(r.item)}</b><br><span style="color:#78716c;font-size:12px">${esc(state(r))}</span>`, `${esc(place(r))}${r.new ? `<br><span style="color:#b91c1c;font-size:12px">baru</span>` : ""}`]))
      .join("")}</table>
  </div>`
      : ""
  }
  ${
    docs.length
      ? `<div style="background:#fff;border-radius:16px;padding:16px;margin-bottom:16px">
    <h2 style="margin:0 0 8px;font-size:15px">Foto KTP penghuni lama akan dihapus</h2>
    <p style="margin:0 0 8px;font-size:13px;color:#57534e">Otomatis 3 bulan setelah keluar, saat pemilik membuka Kozin. Unduh dulu jika masih perlu.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${docs
      .map((x) => row([`<b>${esc(x.room ?? "-")}</b>`, `${esc(x.tenant)}<br><span style="color:#78716c;font-size:12px">${x.files} foto</span>`, esc(formatDate(x.purge_on))]))
      .join("")}</table>
  </div>`
      : ""
  }
  ${
    opts.appUrl
      ? `<p style="margin:0"><a href="${esc(opts.appUrl)}${page}" style="display:inline-block;background:#0e4b50;color:#f6f0e5;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:700;font-size:14px">${d.rent.length ? "Buka Pembayaran" : "Buka Kozin"}</a></p>`
      : ""
  }
  <p style="margin:16px 0 0;font-size:12px;color:#78716c">Dikirim otomatis oleh Kozin, hanya kalau ada yang perlu diurus. Ubah penerima atau matikan di Pengaturan.</p>
</div></body></html>`;

  return { subject, text, html, count };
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
