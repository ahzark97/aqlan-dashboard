import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import "./globals.css";

// Atkinson Hyperlegible Next (everything): drawn for the Braille Institute so
// look-alike characters (1 l I, 0 O, 6 8) never get confused. That matters
// for rupiah amounts and room numbers read on a phone.
const atkinson = Atkinson_Hyperlegible_Next({ variable: "--font-atkinson", subsets: ["latin"] });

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
      className={`${atkinson.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-stone-50 text-stone-900">{children}</body>
    </html>
  );
}
