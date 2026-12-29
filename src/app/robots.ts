import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

// Google may read the public intro page (kozin.id/). Everything else is the
// private app behind the login, which it should not crawl.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/kamar", "/pembayaran", "/pengaturan", "/laporan", "/bill", "/fasilitas", "/tugas", "/alat", "/pesan", "/lapor", "/setup", "/login", "/api"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
