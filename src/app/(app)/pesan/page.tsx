import { titled } from "@/lib/i18n";
import { SettingsParts } from "../pengaturan/settings-parts";
import { QuickMessages } from "./quick-messages";

export const generateMetadata = () => titled("Pesan & email", "Messages & email");

// Ready-made messages to send, then the daily email, which emails to get, and
// the wording of the messages behind Kozin's own buttons. The last ones are
// the same building blocks as Pengaturan. ?kamar=2-1 comes from a room page.
export default async function MessagesPage({ searchParams }: PageProps<"/pesan">) {
  const { kamar } = await searchParams;
  return (
    <SettingsParts tab="email">
      <QuickMessages room={typeof kamar === "string" ? kamar : undefined} />
    </SettingsParts>
  );
}
