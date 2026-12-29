"use client";

// Last-resort screen when the whole app crashes; also reports it to Sentry.
import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    import("@sentry/nextjs").then((s) => s.captureException(error)).catch(() => {}); // only when needed: it is large
  }, [error]);

  return (
    <html lang="id">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", background: "#0e4b50", color: "#f6f0e5" }}>
        <h1 style={{ fontSize: "1.25rem" }}>Ada yang error di Kozin</h1>
        <p>Kesalahan ini sudah tercatat otomatis. Coba muat ulang halaman.</p>
        <button
          onClick={() => reset()}
          style={{ marginTop: "1rem", minHeight: 44, padding: "0 1rem", borderRadius: 8, border: 0, background: "#c8923a", color: "#0e4b50", fontWeight: 600 }}
        >
          Coba lagi
        </button>
      </body>
    </html>
  );
}
