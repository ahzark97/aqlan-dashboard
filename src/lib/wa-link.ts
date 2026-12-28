// A chat with the text already in it. Not wa.me: WhatsApp's own redirect there
// turns every emoji into "�" on a computer (checked 28 Dec 2026). Without a
// number, WhatsApp asks who it is for.
export const waChat = (phone: string | null | undefined, text: string): string =>
  `https://api.whatsapp.com/send?${phone ? `phone=${phone}&` : ""}text=${encodeURIComponent(text)}`;
