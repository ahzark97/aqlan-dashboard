// A throwaway Postgres in memory with every migration applied, for testing
// the money and access rules. It never touches Supabase or real data.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";

const dir = new URL("../supabase/migrations/", import.meta.url);

// The parts of Supabase the migrations expect.
const SUPABASE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  create schema auth; grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  -- "test.aal" stands for the level in the session token.
  create function auth.jwt() returns jsonb language sql stable as
    $$ select jsonb_build_object('sub', nullif(current_setting('request.jwt.claim.sub', true), ''), 'aal', coalesce(nullif(current_setting('test.aal', true), ''), 'aal1')) $$;
  create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users (id) on delete cascade, friendly_name text, factor_type text default 'totp', status text default 'unverified', created_at timestamptz default now());
  create schema storage; grant usage on schema storage to anon, authenticated, service_role;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
  alter table storage.objects enable row level security;
  grant all on storage.objects to anon, authenticated, service_role;
  create function public.rls_auto_enable() returns void language sql as 'select';
`;

export const OWNER = "00000000-0000-0000-0000-00000000000a";
export const STAFF = "00000000-0000-0000-0000-00000000000b";
export const STRANGER = "00000000-0000-0000-0000-00000000000c"; // signed in, no profile

// UPTO=0070: stop before that migration, to try the app on an older database.
export async function openDb() {
  const db = new PGlite();
  await db.exec(SUPABASE);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql") && (!process.env.UPTO || f < process.env.UPTO)).sort()) {
    try {
      await db.exec(readFileSync(new URL(f, dir), "utf8"));
    } catch (e) {
      throw new Error(`${f}: ${e.message}`);
    }
  }
  await db.exec(`
    insert into auth.users (id, email) values
      ('${OWNER}', 'owner@example.test'), ('${STAFF}', 'staff@example.test'), ('${STRANGER}', 'x@example.test');
    insert into public.profiles (id, full_name, role, property_id)
      select v.id::uuid, v.n, v.r::public.app_role, p.id from public.properties p,
        (values ('${OWNER}', 'Pemilik Uji', 'owner'), ('${STAFF}', 'Staf Uji', 'staff')) v(id, n, r) where p.founding;
  `);
  return db;
}

// Runs fn as one user inside a transaction that is always undone, so every
// test starts from the same clean database.
export async function as(db, who, fn) {
  const undo = new Error("undo");
  let result;
  await db
    .transaction(async (tx) => {
      const be = async (id) => {
        await tx.exec("reset role");
        await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [id === "admin" ? "" : (id ?? "")]);
        if (id !== "admin") await tx.exec(`set local role ${id ? "authenticated" : "anon"}`);
      };
      const q = async (sql, args = []) => (await tx.query(sql, args)).rows;
      const one = async (sql, args) => Object.values((await q(sql, args))[0] ?? {})[0];
      // Expects the database to refuse, then carries on.
      const refused = async (sql, args, pattern) => {
        await tx.exec("savepoint s");
        let message = null;
        try {
          await tx.query(sql, args);
        } catch (e) {
          message = e.message;
        }
        await tx.exec("rollback to savepoint s");
        if (message === null) throw new Error(`Seharusnya ditolak: ${sql}`);
        if (pattern && !pattern.test(message)) throw new Error(`Ditolak dengan alasan lain: ${message}`);
      };
      await be(who);
      result = await fn({ q, one, refused, be, exec: (s) => tx.exec(s) });
      throw undo;
    })
    .catch((e) => {
      if (e !== undo) throw e;
    });
  return result;
}
