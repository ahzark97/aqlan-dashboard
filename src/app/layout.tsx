import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import "./globals.css";

// Brand type: a soft serif for headings (like the "Aqlan" wordmark)
// and a clean sans for everything else (like the listing text).
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: "Aqlan Residence",
  description: "Manajemen Kost Aqlan Kemayoran",
  robots: { index: false, follow: false }, // private tool: keep out of search engines
};

export const viewport: Viewport = {
  themeColor: "#0e4b50",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${dmSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-stone-50 text-stone-900">{children}</body>
    </html>
  );
}
