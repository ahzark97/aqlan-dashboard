# Setup guide — Aqlan Residence (Slice 1)

Follow these steps once. Total time: about 20 minutes. Nothing here costs money.

## 1. Create the Supabase project (free)
1. Go to <https://supabase.com/dashboard> and sign in.
2. **New project**:
   - Name: `aqlan-residence`
   - Region: **Southeast Asia (Singapore)**, the closest to Jakarta
   - Plan: Free
3. Choose a strong database password and save it in your password manager. The app itself doesn't need it.

## 2. Create the database tables
1. In the project, open **SQL Editor**, then **New query**.
2. Run these three files from `supabase/migrations/` one at a time, in this order:
   1. `0001_init.sql`
   2. `0002_seed_rooms.sql`
   3. `0003_bills_inventory_reports.sql`

   For each one: open the file, copy everything, paste it into the editor, and press **Run**. Each should say "Success".
3. Open **Advisors → Security Advisor** and check there are no red (error) items.

## 3. Lock down sign-in
1. **Authentication → Sign In / Providers**:
   - Turn **off** "Allow new users to sign up". This is important: otherwise anyone could create an account.
   - Keep **Email** enabled.
2. **Authentication → Users → Add user → Create new user**, done twice: once for you and once for your dad.
   - Enter the email and a strong password. Each person can change theirs later.
   - Tick **Auto Confirm User**, so no confirmation email is needed.
3. Copy each new user's **UID** from the Users list.

## 4. Give both accounts access
In the **SQL Editor**, run this with the two UIDs and your dad's name filled in:

```sql
insert into public.profiles (id, full_name, role) values
  ('PASTE-YOUR-UID-HERE', 'Ahza Fam', 'owner'),
  ('PASTE-DAD-UID-HERE',  'NAMA AYAH', 'owner');
```

An account with no row here can log in, but sees only "Akun belum diaktifkan" and can read no data.

## 5. Run the app on your computer
1. Copy `.env.example` to a new file called `.env.local`.
2. Fill in the two values from Supabase **Connect** (or **Project Settings → API Keys**):
   - the Project URL
   - the **publishable** key, which starts with `sb_publishable_`

   **Never** use the secret key (`sb_secret_…`); the app refuses to start with it.
3. In a terminal in this folder:

```powershell
npm install
```

```powershell
npm run dev
```

4. Open <http://localhost:3000>, log in, then go to **Pengaturan** and enter the bank account details.

## 6. Put it online (later, when you're ready)
Planned host: **Netlify free** (allows business use). Domain: **aqlanresidence.com** (yearly, about USD 12).

1. Put the code on GitHub (private repository).
2. In Netlify: **Add new site → Import from GitHub**, and set the same two environment variables there.
3. In Supabase **Authentication → URL Configuration**, set the Site URL to the live address.

I'll walk you through this step when we get there.

## Notes
- **Why passwords and not email codes?** New free Supabase projects can't customise login emails without their own email service. Email login codes and "forgot password" will come with the email-alert slice, which sets up that service. Until then, a forgotten password is reset by the other owner in **Authentication → Users**.
- Login attempts are rate-limited by Supabase.
- The 13 rooms, standard facilities and the four monthly bills are already created by the migrations.

## Sign in with Google

The button appears by itself on /login, /daftar and staff invites within about a minute of switching Google on in Supabase. No key goes in this repo or in Netlify.

1. console.cloud.google.com → Google Auth Platform: app name Kozin, audience External, scopes `openid`, `email`, `profile`.
2. Clients → Create client → Web application. Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback` (copy it from Supabase).
3. Supabase → Authentication → Sign In / Providers → Google: paste the Client ID and Client Secret, switch it on.
4. Supabase → Authentication → URL Configuration → Redirect URLs: `https://kozin.id/**` and, for testing, `http://localhost:3000/**`.
5. Audience → Publish app, or only the listed test users can sign in.

An existing account with the same email stays one account. A new person with no kos goes to /mulai, or sees "not activated yet" while sign-up is closed.

## Sign-up email

`supabase/templates/confirm-email.html` is the text of the confirmation email.
It isn't applied by itself: paste it in Supabase, Authentication → Emails →
Confirm sign up. Subject: `Satu langkah lagi: konfirmasi email Kozin Anda`.
Its link carries the one-time token itself, so it also works on another device
than the one used to sign up.

`supabase/templates/reset-password.html` is the new-password email, for "Reset password";
subject: `Buat kata sandi baru Kozin`. Both files are made by
`node scripts/email-templates.mjs`, in the same frame as every other Kozin
email (`src/lib/email-look.ts`).

## Two-step sign-in (0075)

Anyone can turn it on under Akun saya > Login dua langkah. It uses Supabase's
app-authenticator codes, which are on by default. Someone who lost every phone
can't get in: after checking who they are, delete their MFA factor in Supabase
(Authentication > Users > the person). Then the password alone works again.

## Nightly deletion of old ID photos

Photos of KTP, KK and marriage books go 3 months after a tenant moves out. Without this job that only happens when an owner opens the Dashboard. In this order:

1. Run `supabase/migrations/0076_daily_doc_purge.sql` in the SQL Editor.
2. Deploy the Edge Function: `npx supabase functions deploy doc-purge --project-ref <project ref>`. It needs no new key: Supabase supplies its own, and it checks the `ALERT_SECRET` that Netlify already has.
3. Deploy the app. Netlify then calls the function every night at 01:30 WIB. In Netlify → Functions → `doc-purge`, **Run now** and read the log. It should say `"live":false` with how many tenants and files are due. Nothing is deleted yet.
4. Happy with the numbers? Switch it on in the SQL Editor: `update private.doc_purge_switch set live = true;`. To stop it: `set live = false`.
5. Only then change the texts that say photos go "when the owner opens the Dashboard": `src/app/landing/faq.tsx`, `src/app/privasi/page.tsx` and the daily email in `src/lib/alerts.ts`.
