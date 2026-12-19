import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// Plus Jakarta Sans (body) was drawn for Jakarta's city identity.
// Bricolage Grotesque (headings, big numbers) gives the app its character.
// Fraunces is used only for the "Aqlan" wordmark, to match the logo artwork.
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["700"] });

export const metadata: Metadata = {
  title: "Aqlan Residence",
  description: "Manajemen Kost Aqlan Kemayoran",
  robots: { index: false, follow: false }, // private tool: keep out of search engines
};

export const viewport: Viewport = {
  themeColor: "#0b3e42",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${jakarta.variable} ${bricolage.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-stone-50 text-stone-900">{children}</body>
    </html>
  );
}
