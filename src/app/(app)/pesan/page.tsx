import { titled } from "@/lib/i18n";
import { isOwner } from "@/lib/auth";
import { SettingsParts } from "../pengaturan/settings-parts";
import { QuickMessages } from "./quick-messages";

export const generateMetadata = () => titled("Pesan & email", "Messages & email");

// Ready-made messages to send, then the daily email, which emails to get, and
// the wording of the messages behind Kozin's own buttons. The last ones are
// the same building blocks as Pengaturan. ?kamar=2-1 comes from a room page.
export default async function MessagesPage({ searchParams }: PageProps<"/pesan">) {
  const { kamar } = await searchParams;
  // Starts next to the settings instead of after them.
  const messages = (await isOwner()) ? QuickMessages({ room: typeof kamar === "string" ? kamar : undefined }) : null;
  return (
    <SettingsParts tab="email">
      {messages}
    </SettingsParts>
  );
}
