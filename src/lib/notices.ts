import "server-only";
import { createClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/alerts";
import { P, esc, facts, kozinMail, type MailPic } from "@/lib/email-look";
import { formatDate, rupiah } from "@/lib/format";
import { PLANS, SITE } from "@/lib/site";
import { kindText, type ReportKind } from "@/lib/tasks";
import { SITE_URL } from "@/lib/site-url";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// Emails to the owner's own address (migration 0063): the plan or trial is
// about to end, a plan payment came in, a staff member joined. In Indonesian,
// like the daily email. The database decides who gets what and keeps count.

export type Notice = {
  id: string;
  kind: "ending7" | "ending1" | "paid" | "staff" | "contract" | "signup" | "let_in" | "report" | "closing" | "closing3";
  kos: string;
  plan: string;
  emails: string[];
  closing_on?: string | null;
  until: string | null;
  days: number | null;
  trial: boolean;
  order: { id: string; plan: string; months: number; amount: number; method: string | null; paid_on: string; covers_until: string } | null;
  staff: { name: string; finance: boolean } | null;
  newcomer?: string | null; // whose sign-up this is about
  contract?: { tenant: string; room: string; signed_on: string } | null;
  report?: { room: string | null; title: string; kind: ReportKind; photo: boolean } | null;
};

const PIC: Record<Notice["kind"], MailPic> = { ending7: "calendar", ending1: "calendar", paid: "receipt", staff: "person", contract: "shield", signup: "person", let_in: "door", report: "bills", closing: "calendar", closing3: "calendar" };

const planName = (id: string) => PLANS.find((p) => p.id === id)?.name ?? id;

function content(n: Notice, home: string): { subject: string; lines: string[]; rows?: [string, string][]; button: string; link: string } | null {
  const plan = PLANS.find((p) => p.id === n.plan);
  if (n.kind === "paid" && n.order) {
    const o = n.order;
    return {
      subject: `Pembayaran Kozin ${planName(o.plan)} diterima`,
      lines: ["Terima kasih, pembayaran Anda sudah kami terima."],
      rows: [
        ["Kos", n.kos],
        ["Paket", `${planName(o.plan)}, ${o.months === 12 ? "1 tahun" : "1 bulan"}`],
        ["Jumlah", rupiah(Number(o.amount))],
        ...(o.method ? ([["Cara bayar", o.method]] as [string, string][]) : []),
        ["Tanggal bayar", formatDate(o.paid_on)],
        ["Aktif sampai", formatDate(o.covers_until)],
        ["Nomor pembayaran", o.id],
      ],
      button: "Lihat langganan",
      link: `${home}/langganan`,
    };
  }
  if (n.kind === "staff" && n.staff) {
    return {
      subject: `${n.staff.name} bergabung sebagai staf ${n.kos}`,
      lines: [
        `${n.staff.name} sudah menerima undangan Anda dan sekarang bisa masuk ke Kozin sebagai staf ${n.kos}.`,
        n.staff.finance ? "Bisa melihat keuangan, tanpa bisa mengubahnya." : "Tidak bisa melihat keuangan.",
        "Bukan orang yang Anda undang? Hentikan aksesnya di halaman staf.",
      ],
      button: "Atur akses staf",
      link: `${home}/setup/staf`,
    };
  }
  if (n.kind === "signup") {
    return {
      subject: `Pendaftar baru: ${n.newcomer ?? "tanpa nama"}`,
      lines: ["Ada pemilik baru yang mendaftar di Kozin dan sedang menyiapkan propertinya.", "Buka antreannya untuk melihat siapa dan memberi izin masuk."],
      button: "Buka antrean",
      link: `${home}/akun/antrean`,
    };
  }
  if (n.kind === "let_in") {
    return {
      subject: "Akses Kozin Anda sudah dibuka",
      lines: [`${n.kos} sekarang bisa memakai semua halaman Kozin.`, ...(n.trial && n.until ? [`Masa coba Pro berlaku sampai ${formatDate(n.until)}. Belum ada yang perlu dibayar.`] : []), "Mulai dengan menambahkan penghuni yang sudah tinggal."],
      button: "Buka Kozin",
      link: `${home}/`,
    };
  }
  if ((n.kind === "closing" || n.kind === "closing3") && n.closing_on) {
    const on = formatDate(n.closing_on);
    return {
      subject: n.kind === "closing" ? `Akun Kozin ${n.kos} akan dihapus ${on}` : `Sebentar lagi: akun Kozin ${n.kos} dihapus ${on}`,
      lines: [
        `Ada permintaan untuk menghapus akun ${n.kos}. Pada ${on} semua data, foto, dan login pemilik serta stafnya dihapus dan tidak bisa dikembalikan.`,
        "Sampai hari itu semuanya masih bisa dipakai, dan salinan data bisa diunduh, juga di paket Free.",
        "Berubah pikiran, atau bukan Anda yang meminta? Batalkan dengan sekali ketuk, lalu ganti kata sandi Anda.",
      ],
      button: "Lihat atau batalkan",
      link: `${home}/akun/hapus`,
    };
  }
  if (n.kind === "report" && n.report) {
    const r = n.report;
    const where = r.room ? `Kamar ${r.room}` : "Penghuni";
    return {
      subject: `${where} melapor: ${r.title}`,
      lines: [`Laporan baru dari QR kamar di ${n.kos}. Penghuni bisa melihat statusnya begitu Anda menandainya.`],
      rows: [["Dari", where], ["Jenis", kindText(r.kind, (id) => id)], ["Masalah", r.title], ["Foto", r.photo ? "Ada, lihat di Kozin" : "Tidak ada"]],
      button: "Lihat laporan",
      link: `${home}/tugas`,
    };
  }
  if (n.kind === "contract" && n.contract) {
    const c = n.contract;
    return {
      subject: `${c.tenant} sudah menandatangani kontrak`,
      lines: [`Kontrak kamar ${c.room} di ${n.kos} ditandatangani ${formatDate(c.signed_on)}. PDF-nya ada di halaman kamar.`],
      button: "Buka kamar",
      link: `${home}/kamar/${c.room}`,
    };
  }
  if ((n.kind === "ending7" || n.kind === "ending1") && n.until && n.days !== null) {
    const what = n.trial ? "Masa coba Kozin" : `Paket Kozin ${plan?.name ?? ""}`.trim();
    const when = n.days === 0 ? "hari ini" : n.days === 1 ? "besok" : `${n.days} hari lagi`;
    const price = plan?.price ? `${plan.name} ${rupiah(plan.price)} per bulan${plan.yearly ? `, atau ${rupiah(plan.yearly)} per tahun` : ""}.` : null;
    return {
      subject: `${what} berakhir ${when}`,
      lines: [
        `${what} untuk ${n.kos} berlaku sampai ${formatDate(n.until)}.`,
        `Setelah itu semua data tetap bisa dilihat, tetapi tidak bisa diubah sampai Anda ${n.trial ? "memilih paket" : "memperpanjang"}. Kozin tidak menagih otomatis.`,
        ...(price ? [price] : []),
        "Kos sampai 10 kamar tanpa akun staf juga bisa lanjut dengan paket Free.",
      ],
      button: n.trial ? "Pilih paket" : "Perpanjang",
      link: `${home}/langganan`,
    };
  }
  return null;
}

export function noticeMail(n: Notice, home: string) {
  const c = content(n, home);
  if (!c) return null;
  const foot = ["paid", "contract", "signup", "let_in", "closing", "closing3"].includes(n.kind) ? `Ada yang keliru? Balas ke ${SITE.email}.` : "Email ini bisa dimatikan di menu Pesan & email.";
  return {
    subject: c.subject,
    replyTo: SITE.email,
    text: [...c.lines, ...(c.rows ? ["", ...c.rows.map(([k, v]) => `${k}: ${v}`)] : []), "", `${c.button}: ${c.link}`, "", foot].join("\n"),
    html: kozinMail({
      pic: PIC[n.kind],
      title: esc(c.subject),
      preview: esc(c.lines[0]),
      body: c.lines.map((l) => P(esc(l))).join("") + (c.rows ? facts(c.rows.map(([k, v]) => [esc(k), esc(v)])) : ""),
      button: { label: esc(c.button), href: esc(c.link) },
      foot: esc(foot),
    }),
  };
}

// Sends everything that is waiting. Called every hour, and right after a
// plan payment, a new staff member or a tenant's report. What fails is offered again later.
export async function sendNotices(): Promise<{ sent: number; failed: number }> {
  const secret = process.env.ALERT_SECRET;
  const out = { sent: 0, failed: 0 };
  if (!secret || !process.env.RESEND_API_KEY) return out;
  const db = createClient(supabaseUrl(), supabaseKey(), { auth: { persistSession: false } });
  const home = process.env.APP_URL?.replace(/\/+$/, "") || SITE_URL;
  for (let i = 0; i < 50; i++) {
    const { data, error } = await db.rpc("notice_claim", { p_secret: secret });
    if (error) {
      console.error("notices: claim failed", error.message);
      out.failed++;
      break;
    }
    if (!data) break;
    const n = data as Notice;
    const mail = noticeMail(n, home);
    const problem = mail && n.emails.length ? await sendEmail(n.emails, mail).catch((e: unknown) => String(e)) : null;
    if (problem) {
      console.error("notices: send failed", n.kind, problem);
      out.failed++;
      continue;
    }
    await db.rpc("notice_done", { p_secret: secret, p_id: n.id });
    if (mail && n.emails.length) out.sent++;
  }
  return out;
}
