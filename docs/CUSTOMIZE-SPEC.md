# Customizable settings and a friendlier UI — spec v0.1, 2026-12-23

Goal: turn the hard-coded rules in docs/HARDCODED.md into settings an owner
can change, without making Pengaturan a maze. Rule of thumb: each item gets
the smallest change that covers real kos, with a sensible default, so an
owner who never opens Pengaturan still has a working kos.

Everything stays owner-only unless it says staff. Money stays integer
rupiah. Every new table gets RLS on day one.

## Decisions per item

### 1. Pay-ahead discounts: any month count 2–12
- Today the database already takes 2–24 months; only the form offers 3, 6, 12.
- Change: the form lets the owner add a rule for any 2–12 months
  (percent or rupiah off). 1 month is not "ahead", so it isn't offered.
- No schema change (the check stays 2–24; the form caps at 12).
- Worth it: yes, it's small. Some kos give a deal for 2 or 4 months.

### 2. Expense categories: owner's own list
- New table `expense_categories (id, name 2–40 chars, builtin enum or null,
  hidden bool, sort int)`. Seeded with today's built-ins (listrik gedung,
  air PAM, internet, gaji penjaga, komisi, layanan online, perawatan, lainnya).
- Owner can rename, hide, reorder, and add new ones (e.g. "PBB", "Keamanan
  RT", "Sampah"). Built-ins can't be deleted, only hidden, because komisi
  and perawatan are created automatically.
- `expenses` and `recurring_bills` get `category_id` (FK). The old enum column
  stays and is set to `lainnya` for custom categories, so old reports keep
  working. Reports group by `category_id`.
- Chart colors: built-ins keep their color; custom ones use the next chart
  color, and small ones fall into stone-400 as today.

### 3. Payment methods and bank accounts
- Payment method: add `qris` and `ewallet` to the enum, plus an optional
  short label on the payment ("GoPay", "DANA", "OVO", "ShopeePay"). Cash,
  transfer and "from deposit" stay.
- Bank accounts: new table `payout_accounts (id, kind bank|ewallet|qris,
  name, number, holder, is_default, sort)`, up to 3. The default one goes in
  WhatsApp bills; the bill message can list all of them.
- The QRIS picture itself is NOT stored in v1 (it would be one more private
  upload to protect). Owners write "QRIS tersedia, minta di penjaga" or similar.
- The current single bank fields move into the first row and are kept in
  sync for one release, then dropped.
- **As built (0049):** simpler. The bank fields in Pengaturan stay the main
  account; `payout_accounts` holds up to 2 extra ways to pay (no default
  flag, nothing to sync). WhatsApp messages list the main account first,
  then the extras.

### 4. Promo months, bill repeat, guest fee
- Promo months 1–12 at move-in: keep. Longer promos are rare; a discount
  rule covers them.
- Bill repeat: change from monthly/yearly to "every 1–12 months" (monthly =
  1, yearly = 12, plus every 3 or 6 months for things like PBB installments
  or sampah). One `interval_months` column replaces the kind.
- Guest fee per night: keep. Add an optional "free nights per month"
  (default 0) because many kos let family stay 1–2 nights free. No per-week
  or per-person prices; they add questions without much gain.

### 5. Facility conditions and custom items
- Conditions today: tersedia, rusak, perlu perbaikan, perlu penggantian.
  Add one: **hilang** (missing). Nothing else; "dipinjam / disimpan" can go
  in the note.
- Custom items: the add-item form gets "Lainnya…" with a name field. A custom
  item shows a plain box icon until the owner adds a photo. No new item
  types beyond name, room, condition, photo, purchase date/cost.

### 6. No pre-filled Aqlan numbers for new kos
- Database defaults for rent, DP, deposit, guest night and commission
  become NULL (not set). Aqlan's stored values don't change.
- Forms show an empty field with an example in grey ("contoh 1.500.000").
- Anything that needs a missing price stops with a clear message and a link
  to set it (e.g. "Isi harga tamu menginap dulu di Pengaturan → Harga").
  The guest-night fallback of 50rb and the commission fallback of 500rb in
  SQL are removed.

### 7. WhatsApp wording and email hour
- New table `message_templates (key, body)` for: rent reminder, overdue
  warning, guest-night bill, service bill, late-fee notice, move-out warning.
- Body uses fill-ins: {nama}, {kamar}, {jumlah}, {jatuh_tempo}, {bulan},
  {rekening}, {kos}. A live preview with sample data, a "kembalikan ke
  bawaan" button, and a check that blocks unknown fill-ins.
- Text only, max 600 characters. No per-tenant templates.
- Daily email time: owner picks any hour, 00:00–23:00 WIB (default 07:00). The scheduled function
  runs every hour and sends only at the chosen hour (24 runs a day, within
  Netlify's free allowance; medium confidence, check usage after a week).

### 8. Dashboard shortcuts
- A catalogue of about 10 shortcuts (tambah penghuni, catat pembayaran,
  catat bill, tamu menginap, layanan, cek fasilitas, laporan, kirim pengingat
  telat, chat penjaga, kos saya).
- Each user picks up to 6 and orders them (up/down buttons, not drag, so it
  works on phones). Saved per user in `profiles.dashboard_shortcuts text[]`.
  Staff only see shortcuts they're allowed to use.

### 9. Water (or other costs) paid by tenants
Three ways a kos charges water, and how Kozin covers each:
1. **Included in rent** — what Aqlan does today. Nothing to change.
2. **Flat monthly fee** (air Rp50rb, parkir motor Rp30rb, wifi Rp50rb):
   new "biaya bulanan tetap". The owner defines it once (name, amount, all
   rooms or chosen rooms) and it is added as a line on every rent bill.
   Table `monthly_fees (id, name, amount, applies_to all|rooms)` plus
   `monthly_fee_rooms`. Shows on the bill and in WhatsApp as its own line.
3. **Metered** (per m³ or per kWh token): uses the existing tenant services.
   Add presets "Air (m³)" and "Listrik (kWh)"; the owner or staff records the
   reading each month as a service, and it lands on the tenant's bills.
   Staff can record readings without seeing amounts.
- In Laporan, flat fees and metered services count as income, separate from
  rent.

### 10. Making the UI fun (small, not noisy)
- A short celebration (confetti burst, under 1 second) when a month's rent
  is fully paid and when every bill is paid. Off when the phone asks for
  reduced motion.
- Friendly empty states with the step pictures (step-art.tsx) instead of
  plain text: no tenants yet, no bills yet, no broken items.
- Saved buttons tick over to "Tersimpan ✓" for a moment.
- Greeting line rotates a small, kos-flavoured tip each day.
- No sounds, no mascots, nothing that slows down recording a payment.

## Order of work (each one is its own commit, DB first)
1. No pre-filled numbers (6) — affects every new owner, smallest.
2. Pay-ahead 2–12 (1), bill repeat every N months (4), hilang + custom items (5).
3. Expense categories (2).
4. Payment methods and accounts (3).
5. Monthly fees and meter presets (9).
6. WhatsApp templates and email hour (7).
7. Dashboard shortcuts (8).
8. Fun touches (10), spread over the above.

## Not in this round
- QRIS image upload, per-tenant message templates, drag-and-drop, more
  languages or currencies, multi-kos (Juragan).
