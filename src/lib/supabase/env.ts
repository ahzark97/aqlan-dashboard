// Only the project URL and the publishable key are used by this app.
// Both are safe in the browser: every table is protected by Row Level Security.
// NEVER add the service-role / secret key here or in any NEXT_PUBLIC_ variable.

export function supabaseUrl(): string {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!value) throw new Error("NEXT_PUBLIC_SUPABASE_URL belum diisi (lihat .env.example).");
  return value;
}

export function supabaseKey(): string {
  const value = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!value)
    throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY belum diisi (lihat .env.example).");
  if (value.startsWith("sb_secret_"))
    throw new Error("Kunci rahasia (secret key) tidak boleh dipakai di aplikasi ini.");
  return value;
}
