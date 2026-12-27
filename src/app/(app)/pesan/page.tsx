import { titled } from "@/lib/i18n";
import { SettingsParts } from "../pengaturan/settings-parts";

export const generateMetadata = () => titled("Pesan & email", "Messages & email");

// The daily email, which emails to get, and the wording of the WhatsApp
// messages. The same building blocks as Pengaturan, on a page of their own.
export default function MessagesPage() {
  return <SettingsParts tab="email" />;
}
