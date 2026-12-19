# Aqlan Residence — kos management

Private management app for Kost Aqlan Kemayoran (13 rooms, putri + pasutri). It's used by the owner and their father only.

- **Spec:** [docs/SPEC.md](docs/SPEC.md)
- **First-time setup:** [docs/SETUP.md](docs/SETUP.md)
- **Database:** [supabase/migrations](supabase/migrations). Run these in order; every table has Row Level Security.

**Stack:** Next.js 16 (App Router, Cache Components) · Supabase (Postgres, Auth, Storage) · Netlify.

## Commands

```powershell
npm run dev
```

```powershell
npm run build
```

```powershell
npm run lint
```

## Security rules
- Only `NEXT_PUBLIC_SUPABASE_URL` and the **publishable** key are used. Never add the secret/service-role key.
- Login is checked in `src/proxy.ts` and again in `src/lib/auth.ts` (`getClaims`, never `getSession`). Every Server Action re-checks the user.
- Sign-up is disabled in Supabase. Accounts are created by the owner, and access is granted via `public.profiles`.
- Private data is never put in a `use cache` scope.
