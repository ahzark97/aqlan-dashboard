import type { MetadataRoute } from "next";

// Lets a phone install Kozin from the browser: own icon, no address bar. No
// service worker on purpose: nothing about tenants is kept on the phone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Kozin", short_name: "Kozin", description: "Aplikasi untuk mengurus kos dan kontrakan.", lang: "id",
    // ?app: signed out, the installed app opens the login page, not the landing page (supabase/proxy.ts).
    start_url: "/?app", scope: "/", display: "standalone", background_color: "#0e4b50", theme_color: "#0b3e42",
    icons: [
      { src: "/app/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/app/icon-full-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
