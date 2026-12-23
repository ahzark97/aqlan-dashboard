import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

// Only the public intro page. Logged-out visitors see it at kozin.id/.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 }];
}
