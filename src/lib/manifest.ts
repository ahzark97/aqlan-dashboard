import { PAGE } from "./theme";

// Lets a phone install Kozin from the browser: own icon, no address bar. No
// service worker on purpose: nothing about tenants is kept on the phone.
// Android paints its start screen and the strip under the app (back and home)
// in these colours, and only looks here again now and then, so they follow the
// theme that is shown. Always the same address and id: it stays one app.
export const manifest = (shown: string | undefined) => ({
  id: "/", name: "Kozin", short_name: "Kozin", description: "Aplikasi untuk mengurus kos dan kontrakan.", lang: "id",
  // ?app: signed out, the installed app opens the login page, not the landing page (supabase/proxy.ts).
  start_url: "/?app", scope: "/", display: "standalone",
  background_color: PAGE[shown === "light" ? "light" : "dark"], theme_color: PAGE[shown === "light" ? "light" : "dark"],
  icons: [
    { src: "/app/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/app/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "/app/icon-full-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
});
