import type { MetadataRoute } from "next";
import { GUIDES } from "@/lib/guides";
import { SITE_URL } from "@/lib/site-url";

// The public intro page (kozin.id/) and the free guides.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 }, ...GUIDES.map((g) => ({ url: SITE_URL + g.href, changeFrequency: "yearly" as const, priority: 0.7 }))];
}
