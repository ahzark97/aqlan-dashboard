// Every email Kozin sends wears this frame (owner's rule, 27 Dec 2026): teal
// top with the K, a picture, a clear title and one gold button. Plain tables
// and inline styles, because mail programs ignore the rest. No imports, so
// scripts/email-templates.mjs can use it for the emails Supabase sends too.

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Pictures in public/mail: PNG on a solid tile, made large. Mail programs turn
// WebP into something else, which left the see-through parts black.
export type MailPic = "door" | "key" | "mail" | "calendar" | "receipt" | "person" | "safe" | "bills" | "shield";

export type MailLook = {
  title: string;
  body: string; // HTML: escape what people typed with esc()
  preview?: string; // the grey line beside the subject in the inbox
  pic?: MailPic;
  button?: { label: string; href: string };
  under?: string; // HTML below the button, inside the card
  foot: string; // HTML in small print below the card
  wide?: boolean; // for lists
  lang?: string;
};

export const P = (html: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:25px;color:#44403c">${html}</p>`;

// Label and value, one per line.
export const facts = (rows: [string, string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 8px;font-size:15px;line-height:21px">${rows
    .map(([k, v]) => `<tr><td align="left" valign="top" style="padding:10px 12px 10px 0;border-bottom:1px solid #eee7da;color:#57534e">${k}</td><td align="right" valign="top" style="padding:10px 0;border-bottom:1px solid #eee7da;font-weight:700;word-break:break-word">${v}</td></tr>`)
    .join("")}</table>`;

// A list under its own heading. The last cell of a row stands right.
export const list = (heading: string, rows: string[][], note = "") =>
  `<h2 style="margin:22px 0 4px;font-size:17px;line-height:23px;color:#0e4b50;text-align:left">${heading}</h2>${note ? `<p style="margin:0 0 4px;font-size:13px;line-height:19px;color:#78716c;text-align:left">${note}</p>` : ""}${
    rows.length
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:21px">${rows
          .map((cells) => `<tr>${cells.map((c, i) => `<td align="${i === cells.length - 1 ? "right" : "left"}" valign="top" style="padding:10px ${i === cells.length - 1 ? "0" : "12px"} 10px 0;border-bottom:1px solid #eee7da${i === cells.length - 1 ? ";font-weight:700" : ""}">${c}</td>`).join("")}</tr>`)
          .join("")}</table>`
      : ""
  }`;
export const small = (html: string, color = "#78716c") => `<span style="font-size:13px;font-weight:400;color:${color}">${html}</span>`;

export function kozinMail({ title, body, preview, pic, button, under, foot, wide = false, lang = "id" }: MailLook): string {
  return `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#f6f0e5;font-family:'Red Hat Text',Arial,Helvetica,sans-serif;color:#1c1917">
${preview ? `<div style="display:none;max-height:0;overflow:hidden">${preview}</div>\n` : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f0e5"><tr><td align="center" style="padding:28px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${wide ? 580 : 480}px">
  <tr><td bgcolor="#0e4b50" style="background:#0e4b50;border-radius:20px 20px 0 0;padding:20px 24px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td width="40" height="40" align="center" bgcolor="#f6f0e5" style="background:#f6f0e5;border-radius:10px;font-size:24px;line-height:40px;font-weight:800;color:#0e4b50">K</td>
      <td style="padding-left:12px"><div style="font-size:20px;line-height:24px;font-weight:700;color:#f6f0e5">Kozin</div><div style="font-size:13px;line-height:18px;color:#d9b26a">Kelola kos jadi cozy.</div></td>
    </tr></table>
  </td></tr>
  <tr><td bgcolor="#ffffff" align="center" style="background:#ffffff;border-radius:0 0 20px 20px;padding:28px 24px 32px">
    ${pic ? `<img src="https://kozin.id/mail/${pic}.png" width="96" height="96" alt="" style="display:block;border:0;border-radius:24px;margin:0 auto 14px">` : ""}
    <h1 style="margin:0 0 12px;font-size:25px;line-height:31px;color:#0e4b50">${title}</h1>
    ${body}
    ${button ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin-top:22px"><tr><td align="center" bgcolor="#c8923a" style="background:#c8923a;border-radius:14px">
      <a href="${button.href}" style="display:inline-block;padding:15px 30px;font-size:17px;line-height:22px;font-weight:700;color:#1f1604;text-decoration:none">${button.label}</a>
    </td></tr></table>` : ""}
    ${under ? `<div style="margin-top:22px;font-size:13px;line-height:20px;color:#78716c">${under}</div>` : ""}
  </td></tr>
  <tr><td align="center" style="padding:18px 12px;font-size:12px;line-height:19px;color:#78716c">${foot}</td></tr>
</table>
</td></tr></table>
</body>
</html>
`;
}

export const ASK = `Ada pertanyaan? Tulis ke <a href="mailto:info@kozin.id" style="color:#0e4b50">info@kozin.id</a>`;
