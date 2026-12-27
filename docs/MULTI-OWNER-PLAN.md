# Kozin for many kos: sign-up, plans, staff

Status (2026-12-24): **built and tested on this computer; not on the live database and not deployed.** Migration `0058_many_kos.sql`. The first section is what was built; the draft of 2026-12-21 below it is kept for the reasons behind the decisions. Where they differ, this section counts.

## What was built

- One login belongs to one kos: `profiles.property_id` (no separate members table). `properties` holds the kos; Kost Aqlan is the `founding` one, Pro and free of charge.
- Every kos table has `property_id` and one extra **restrictive** policy (`own_kos_only`). The older owner/staff policies are unchanged. A trigger (`zz_same_kos`) refuses rows that point at another kos; it is used instead of composite foreign keys, which would have made the app's nested reads ambiguous.
- A trial or paid period that ends makes the kos read-only (`can_write()`), except deleting ID photos and stopping a staff member's access. The owner can move to Free if the kos fits.
- Limits in the database: rooms and staff. Costs, reports, report files, facilities and late fees are locked in the pages only.
- Pages: `/daftar`, `/mulai` (name, kos name, trial or Free), then Kos Saya; `/setup/staf` and `/gabung` for staff invites (one use, 7 days, only the hash is stored).
- Files go in a folder per kos. The founding kos's older files stay where they are; nothing has to be moved.
- Daily email: one per kos, Pro only.
- Tests: `npm test` (two kos attack each other on every table, file bucket and function) and `npm run test:daftar`.

## Going live, in this order

1. Take a fresh backup of the live database.
2. Apply `0058` to the live database, right before the deploy. Between the two, one thing in the old app fails: saving the document rules in Pengaturan.
3. Check: rooms, tenants, invoices, payments and file counts unchanged; both owners and the staff member can sign in.
4. Deploy. Sign-up stays closed until step 7.
5. Supabase → Authentication → Emails → SMTP: check that the Resend sender is on (kozin.id is verified in Resend, and its key "supabase-auth" was used on 2026-12-23). Limits: 30 emails per hour in Supabase unless raised, 100 per day on Resend's free plan.
6. Supabase → Authentication → URL Configuration: `https://kozin.id/**` in the redirect list. Sign In / Providers: allow new sign-ups, keep "Confirm email" on, minimum password length 10.
   Private trial first: set `SIGNUP_PREVIEW_CODE` in Netlify (a random code, 24+ characters) and open `https://kozin.id/daftar/coba/<code>` once. `/daftar` and `/mulai` then work in that browser only, for 30 days. This hides the pages; while Supabase allows new sign-ups, someone technical could still create a login directly.
7. Open since 27 Dec 2026, with a queue (docs/SIGNUP-HOLD-SPEC.md). To close: `SIGNUP_OPEN=0` in Netlify, then redeploy. This also changes the buttons on the landing page.
8. Sign up once with a second email of your own and check that you see an empty kos.

Before step 7: the open points in LEGAL-REVIEW.md and a way to pay (Midtrans).

Later, only if owners ask for it (decided 2026-12-24): tenants paying online. Each kos owner then connects their own payment account, so rent goes straight to them and bills mark themselves paid. Rent never passes through Kozin.

---

# Draft of 2026-12-21

## 0. Risks first

| # | Risk | How bad | What the plan does about it | Confidence |
|---|------|---------|-----------------------------|------------|
| 1 | A mistake in the new row-level security (RLS) shows one kos's tenants, money or **KTP scans** to another kos. | Worst case. Legal and trust damage. | Every policy is built from one helper (`current_property_id()`). Child rows can't point at another kos's rows (composite foreign keys). Before going live, a SQL test logs in as users of two test kos and checks that each sees 0 rows of the other, on every table and both private buckets. | High that the design is right; the test is what proves it. |
| 2 | The live kos (13 rooms, 7 tenants, 13 invoices, 8 payments, 18 files) loses data or stops working during the change. | High. | Copy every table into a `backup_20261221` schema first. One migration, one transaction: it either all applies or nothing does. New `property_id` columns default to the user's own kos, so **today's app keeps working unchanged** right after the migration, before any new code ships. | High. |
| 3 | Sign-up emails don't arrive. Supabase's built-in email sender is for testing: it is heavily rate-limited and (likely) only sends to addresses in your Supabase team. | Blocks sign-up if email confirmation is on. Password reset for new owners won't work either. | v1: turn **"Confirm email" off**, so a new owner is signed in right after sign-up. Later: custom SMTP (Resend, which you already use). That needs a domain you own, which is a paid purchase, so I'll ask first. | Medium on the exact Supabase limits. |
| 4 | Open sign-up attracts bots that create junk kos. | Low (small cost, no data leak). | One kos per login, a room limit per plan. Add a CAPTCHA (free Cloudflare Turnstile) if junk appears. | High. |
| 5 | Moving the 18 existing files to new folder names fails halfway. | Medium (a file link breaks; the file itself stays). | A one-off script moves them one by one and updates the path column after each move. It can be re-run. Until it finishes, a temporary rule still lets the live kos read its old paths. | High. |

## 1. Spec

**Users**
- *Owner*: signs up with email and password, creates exactly one kos, pays (manually for now).
- *Staff*: joins a kos through an invite link from its owner. Can't create a kos.
- *Kozin admin* (you): sets a kos's plan and paid-until date in the Supabase SQL editor. There is no admin screen in v1.
- One login belongs to one kos. A second kos means a second login.

**Flows**
1. **Sign up** (`/daftar`): name, email, password, kos name. This creates the account, the kos, the owner membership and the plan the owner picked (Free, or a 14-day Pro trial), then opens the wizard.
2. **Setup wizard** (`/mulai`). Each step can be skipped and finished later from Settings. Progress is shown on the dashboard's existing yellow "finish setup" card.
   1. *Rooms*: the number of floors, and rooms per floor. Codes are generated as `floor-number` (`1-1`, `1-2` …), the format the app already uses. Rooms can be removed or marked "not for rent" afterwards.
   2. *Prices*: single rent, couple rent, booking DP, deposit, guest fee per night.
   3. *Bank account*: bank, account number, account holder. These are shown in WhatsApp bill messages.
   4. *Staff*: an optional invite link to send by WhatsApp. No email service is needed.
3. **Invite staff**: the owner creates a link that is valid for 7 days and can be used once. The staff member opens it, signs up or logs in, and joins that kos as staff.
4. **Plans and trial**
   - A new kos starts on **Free**, or on a **14-day Pro trial** if the owner picks it. (Three plans since 2026-12-25: Basic was folded into Pro.)
   - The trial ends, or a paid plan's `paid_until` date passes → the kos becomes **read-only**. The owner and staff can still see everything, but nothing can be added or changed. A banner says how to pay, with a WhatsApp link to you.
   - Whenever the kos is within Free limits (≤ 10 rooms, no staff), the owner can switch to **Free** by themselves. Free never expires.
   - You record a payment by setting `plan` and `paid_until` in SQL.
   - Limits are enforced in the database, not only in the screens:

     | | Free | Pro (Rp79k) |
     |---|---|---|
     | Rooms | 10 | No limit |
     | Staff | 0 | 3 (Juragan: no limit) |
     | Operating costs, reports, Excel/PDF files | No | Yes |
     | Facilities, repairs, late fees | No | Yes |
     | Morning alert email | No | Yes |

     Set 2026-12-23 after comparing KosBos, KelolaPro and Kamaru, which are all
     free for 20+ rooms. Free is kept at 10 on purpose (owner decision): a kos
     with 11+ rooms is a business that pays. Since 2026-12-26 the plan is Pro (Rp79k) = 1 kos and Juragan (Rp119k) = 2–8 kos, not built yet, which
     opens later.

     The feature lines (the last two rows) are gated in the app only for v1.
5. **The existing kos (Aqlan)** becomes kos #1. Its plan is `pro` with no end date. You and your dad are owners, the cleaner is staff. Nothing changes for any of you.

## 2. Schema

### New tables
```sql
properties (
  id uuid pk, name text,
  plan text check (plan in ('free','pro')) default 'pro',
  trial_ends_at timestamptz,        -- Pro trial only: now() + 14 days
  paid_until date,                  -- null + plan 'free' = free forever
  comped boolean default false,     -- true for Aqlan: never read-only
  created_by uuid, created_at timestamptz
)
property_members (
  property_id uuid fk, user_id uuid fk auth.users,
  role app_role ('owner'|'staff'), created_at,
  primary key (property_id, user_id),
  unique (user_id)                  -- one kos per login
)
property_invites (
  id uuid pk, property_id uuid fk, role app_role default 'staff',
  token_sha256 text unique,         -- only the hash is stored
  expires_at timestamptz, created_by uuid,
  used_by uuid, used_at timestamptz
)
```

### Changes to existing tables
- `property_id uuid not null references properties` is added to `property_settings`, `rooms`, `tenants`, `tenancies`, `tenant_documents`, `invoices`, `payments`, `guest_stays`, `recurring_bills`, `expenses`, `facility_types`, `facility_items`, `facility_events`, `building_meters` and `alert_log`.
  - Default: `public.current_property_id()`, so inserts from today's code fill it in.
  - An index on `property_id` on each table.
- **No cross-kos links.** Each parent table gets `unique (property_id, id)`. Each child foreign key becomes composite, for example `(property_id, tenancy_id) → tenancies (property_id, id)`. An invoice can't point at another kos's tenancy, even through a security-definer function.
- **Settings**
  - `property_settings`: the single-row `id boolean` key is replaced by `property_id` as the primary key.
  - The Aqlan-specific defaults (name, Rp 2.100.000 …) become 0 or empty for new kos.
- **Uniques that are global today become per kos:** `rooms.code`, `recurring_bills.name`, `facility_types.name` and `alert_log.day` (now keyed by `(property_id, day)`).
- `profiles.role` stops being used; the role lives in `property_members`. The column is kept, unused, for one release, then dropped.

### Helpers (security definer, `search_path = ''`)
- `current_property_id()` → the caller's kos from `property_members`, or null.
- `is_staff()` / `is_owner()`: same names, so existing policies and functions keep compiling. They now mean "owner or staff (or owner) **of `current_property_id()`**".
- `can_write()` → true while the kos is comped, or Free, or in its trial, or `paid_until >= today`.

### RLS (every table)
- **Read:** `property_id = (select current_property_id()) and (select is_staff())`, or `is_owner()` where it is owner-only today (money, documents).
- **Write:** the same condition `and (select can_write())`.
- `properties`: members read their own row. Owners may change only `name`, through an RPC. Plan and date columns can't be written through the API.
- `property_members`: members read their own kos's list. Writes happen only through RPCs.
- `property_invites`: owners read and delete their own kos's invites. Creation happens only through an RPC.
- **Storage.** Paths become `<property_id>/<old path>`. In `tenant-docs` (owner only) and `payment-proofs` and `facility-photos` (rule as today):

  ```sql
  (storage.foldername(name))[1] = (select current_property_id())::text
  ```

### Functions that need care
- **Security definer** functions bypass RLS, so each is scoped to the right kos by hand:
  - `record_guest_stay`: reads the guest fee from the tenancy's own kos instead of `limit 1`.
  - `enforce_move_in_rules`, `refresh_invoice_status`, `check_new_payment`, `guard_payment_change`.
  - `daily_alert_claim` and `daily_alert_done`: loop over kos on Pro, not read-only, with alert emails set, and claim `(property_id, day)`.
- **Security invoker** functions are already limited by RLS:
  - `generate_due_invoices`, `generate_monthly_bills`, `start_tenancy`, `record_payment` and others.
  - Their inserts get `property_id` from the parent row (triggers copy `new.property_id`) rather than relying on the default.
- **Views:**
  - `invoice_overview`: its `cross join property_settings` becomes a join on `property_id`.
  - `monthly_finance` and `deposits_held` are checked the same way.
- **New RPCs:**
  - `create_property(p_name, p_full_name)`: once per user. Creates the kos, membership, settings, profile, a default facility type list and the trial.
  - `create_invite()`: owner only; staff limit checked.
  - `accept_invite(p_token)`: rejected if the caller is already in a kos, or the limit is reached.
  - `remove_member(p_user_id)`: owner only. The last owner can't be removed.
  - `choose_free_plan()`.
  - A trigger on `rooms` enforces the room limit.
- **No service-role key anywhere in the app.** Sign-up, joining and setup all run as the signed-in user through these RPCs.

## 3. Migrating the live kos in place

All of this is in one transaction:
1. `create schema backup_20261221`, then copy every public table into it.
2. Create `properties`, insert Aqlan (plan `pro`, `comped = true`) and keep its id.
3. Insert `property_members` from today's `profiles` (2 owners, 1 staff).
4. Add the `property_id` columns as nullable. Fill every existing row with Aqlan's id. Then set them `not null` with the default.
5. Swap the global uniques for per-kos ones, and add the composite foreign keys.
6. Replace the helpers, policies, views and functions as above.
7. Add **temporary** storage rules that keep the old (unprefixed) paths readable by Aqlan's members.
8. **Check counts** (13 rooms, 7 tenants, 8 tenancies, 13 invoices, 8 payments, 4 expenses, 8 bills, 26 facility types, 266 items) before committing.

After the transaction:
- A one-off local script, using the owner's normal login (not the service-role key), moves the 18 files to `<aqlan id>/...` and updates `storage_path`, `proof_path` and `photo_path`.
- A follow-up migration then drops the temporary storage rules.
- The backup schema is kept for 30 days, then dropped.

Rollback: before step 8 the transaction simply aborts. After it, the old tables are in `backup_20261221`.

## 4. Build order (small slices, each one committed and pushed)

1. **This plan approved.**
2. **Migration 0018**, run on live after a dry run with `begin … rollback` that includes the cross-kos test. App code is unchanged, and the live app is checked to still work.
3. **File move** script, and migration 0019 that drops the temporary rules.
4. **App reads the kos** via `current_property_id()`:
   - `getCurrentUser` returns the kos, role and plan state.
   - Upload paths get the prefix.
   - A read-only banner appears.
5. **Sign-up page** `/daftar` and `create_property`. `/login` links to it, and the "no public sign-up" text goes. *You turn on sign-ups in the Supabase dashboard, with email confirmation off (§0 risk 3).*
6. **Wizard** `/mulai`: rooms, then prices, then bank.
7. **Staff invites**: create the link, send it by WhatsApp, `/gabung` accepts it, remove member.
8. **Plan limits in the app**: feature gating, room and staff limit messages, and the "switch to Free" button.
9. **End-to-end check**:
   - A new email signs up, finishes the wizard and sees only its own kos.
   - Aqlan is unchanged.
   - Read-only is checked by moving a test kos's trial into the past.

## 5. Decisions I need from you

1. **When the trial ends unpaid: read-only, with "switch to Free" offered (my recommendation), or drop straight to Free?** Dropping to Free is awkward when the kos has more than 3 rooms.
2. **May sign-up go live without email confirmation for now** (§0 risk 3)? The alternative is to wait until you buy a domain for email.
3. **OK to keep room codes in the `floor-number` format** (`2-5`) for new kos? Free-form codes like "A1" would mean changing the room pages too.
4. **Approve migrating the live database as described in §3?**
