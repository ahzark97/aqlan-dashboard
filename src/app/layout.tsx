import type { Metadata, Viewport } from "next";
import { SITE_URL } from "@/lib/site-url";
import { Red_Hat_Display, Red_Hat_Text } from "next/font/google";
import "./globals.css";
import { THEME_SCRIPT } from "@/lib/theme";
import { INSTALL_SCRIPT } from "@/lib/install";
import { IPHONES, LAUNCH_SCRIPT, launchPicture } from "@/lib/launch";
import { LogoMark } from "@/components/logo";

// Red Hat Text (body) and Red Hat Display (headings, amounts): one family
// with a plain zero, a clear "1" and wide, easy numbers for rupiah amounts.
const text = Red_Hat_Text({ variable: "--font-rh-text", subsets: ["latin"] });
const display = Red_Hat_Display({ variable: "--font-rh-display", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { template: "Kozin | %s", default: "Kozin | Aplikasi Manajemen Kos & Kontrakan Otomatis" },
  description: "Kozin: aplikasi manajemen kos dan kontrakan. Kelola kos jadi cozy.",
  applicationName: "Kozin",
  // The picture and name WhatsApp and others show with a shared link. The title
  // and description come from each page.
  openGraph: { siteName: "Kozin", type: "website", locale: "id_ID", images: [{ url: `${SITE_URL}/kozin-share.jpg`, width: 1200, height: 630, alt: "Kozin, aplikasi untuk mengurus kos dan kontrakan" }] },
  twitter: { card: "summary_large_image" },
  robots: { index: false, follow: false }, // private tool: keep out of search engines
};

export const viewport: Viewport = {
  viewportFit: "cover", // the bottom bar keeps clear of the iPhone's home line
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0b3e42" },
    { media: "(prefers-color-scheme: dark)", color: "#09110f" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      // Lets Next.js turn smooth scrolling off during page changes.
      data-scroll-behavior="smooth"
      className={`${text.variable} ${display.variable} h-full antialiased`}
      // Dark until the person picks; THEME_SCRIPT may change it before React loads.
      data-theme="dark"
      suppressHydrationWarning
    >
      {/* Installing on a phone (app/manifest.ts). Written out here: Next.js streams
          its own metadata into <body>, where browsers ignore a manifest. */}
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" sizes="180x180" href="/app/icon-apple.png" />
        {IPHONES.map(launchPicture).map((p) => <link key={p.media} rel="apple-touch-startup-image" {...p} />)}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Kozin" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      </head>
      <body className="flex min-h-full flex-col bg-stone-50 text-stone-900">
        {/* First thing in <body>, not <head>: browser extensions often inject
            their own scripts into <head>, which made React report a hydration
            mismatch here. It still runs before anything is painted. */}
        <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + ";" + INSTALL_SCRIPT + ";" + LAUNCH_SCRIPT }} />
        <div id="launch" aria-hidden="true"><LogoMark /><i /></div>
        {children}
      </body>
    </html>
  );
}
