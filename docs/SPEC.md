# Kozin — Kos Management Dashboard: Spec v0.5

App name: **Kozin** (kos + -in; tagline "Kelola kos jadi cozy.", owner choice 2026-12-22: cozy + kos + check-in). The kos name (now Kost Aqlan Kemayoran) is a setting the owner edits in Pengaturan.

Date: 2026-12-20 · Status: v0.4 (2026-12-20), owner answers folded in. Ready to build Slice 1 once §11 is answered (none of it blocks Slice 1).
Property: Kost Aqlan Kemayoran, kos putri / pasutri, Sumur Batu, Kemayoran, Jakarta Pusat
Stack: Next.js (App Router) · Supabase free (Postgres, Auth, private Storage) · Netlify (hosting and the daily schedule) · Resend free (email) · domain from Hostinger. No VPS.
Users: owner + owner's father, both role `owner` (both see everything). Devices: Android phone and computer, so mobile-first.
House rules source: *Tata Tertib Kost Aqlan Kemayoran* (11 points).

---

## 1. Risks and mismatches first

| # | Item | What we do | Confidence |
|---|------|-----------|------------|
| R1 | Resolved 2026-12-20: Tata Tertib §5 now says Rp70.000, matching the app. | — | — |
| R2–R4 | Resolved 2026-12-20: wardrobe with safe added; couple-bed mattress is 200×160 cm; window, trash bin and helmet rack added to every room. | — | — |
| R5 | **The WhatsApp group can't be read automatically.** | The site writes the group message for you (§5). | High |
| R6 | **KTP and marriage-book photos** are protected personal data (UU PDP 27/2022). | Private bucket, owner-only, 60-second links, files deleted 6 months after move-out. | High that the law applies |
| R7 | **Email alerts need a sending service and a domain.** The free email service (Resend) can only email your own address until you verify a domain. | Buy the domain before the alerts slice (§9). | Medium; check Resend's current free plan |
| R8 | **Supabase free plan:** the project pauses after about 7 days of inactivity, and there are no downloadable backups. | A daily scheduled job, plus a monthly manual export. I'm *not* sure the scheduled job inside Supabase counts as activity. The daily alert job on Netlify (Slice 9) calls the database every morning, which should count as activity. | Medium |

## 2. Menu (matches your mock-up)

| Menu | What it does |
|------|--------------|
| **Dashboard** | Rooms filled/total, this month's income vs. bills, **Terlambat** list, due in the next 7 days, bills due, items needing repair |
| **Data Kamar & Penghuni** | 13 rooms by floor and corridor; status, tenant, type (single/pasutri), move-in date (= due day), rate; facilities per room |
| **Pembayaran Kos** | Tagihan (invoices) and Riwayat (history): mark as paid, transfer date, period, share to family group, remind tenant |
| **Bill Bulanan** | Building electricity, IndiHome, PAM water, caretaker salary: amount, due date, paid date, proof |
| **Fasilitas & Inventaris** | Standard facility list, checklist per room, condition, purchase/replacement dates, repair costs |
| **Laporan Keuangan** | Monthly income, expenses, net, arrears (tunggakan), deposits held |

## 3. Property facts

| Corridor | Rooms | Notes |
|----------|-------|-------|
| Lantai 1 | 1-1 … 1-4 | **1-4: couple-size bed, family use (your sister), not rented** |
| Lantai 2 | 2-1 … 2-5 | 2-5: couple-size bed |
| Lantai 3 | 3-1 … 3-4 | 3-4: couple-size bed |

- 13 rooms, 12 rentable. Couples may rent any room.
- **Room info shown in the app:**
  - 3 × 6 m
  - bathroom inside, with shower, sitting toilet, soap rack and towel rail
  - drying room, also used as storage
  - prepaid token electricity, 1300 W
  - iron bed with a rebonded mattress: 200×120 cm, or 200×160 cm in the couple-bed rooms (1-4, 2-5, 3-4); pillow, bolster and sheets
  - desk and chair
  - wardrobe with safe
  - window
  - bucket, scoop, doormat, trash bin, helmet rack
  - AC 3/4 PK

## 4. Money rules

| Item | Rule |
|------|------|
| Rent | Single Rp2.100.000 · Pasutri Rp2.400.000 per month. Optional promo per tenant, e.g. Rp2.000.000 for the first 3 months; it switches to the normal rate by itself. |
| Payment method | Bank transfer only. The app records the **transfer date**. |
| Due date | **The move-in day, every month.** For move-ins on the 29th–31st it's the last day of shorter months, e.g. 31 Jan → 28 Feb → 31 Mar. |
| Month 1 | Paid at the latest on move-in day. |
| **DP (uang muka)** | Rp700.000, paid up front to book the room and **reduce the remaining rent** of month 1 (e.g. 2.100.000 − 700.000 = 1.400.000 left on move-in day). By agreement it is **not refunded if the tenant cancels on their own**; it is then counted as income. Exception button: "Batal + kembalikan DP" (e.g. if you cancel), which records the DP as refunded. |
| **Deposit (jaminan)** | Rp500.000 on move-in, a separate amount **held and returned at move-out** (minus damage, with a reason). Deposits are **not income**; the report shows them separately as "deposit held". |
| Guest fee | Rp70.000 per night per guest, paid before the stay (see R1). |
| Status | **Belum bayar** (before the due date) → **Terlambat** (past the due date and unpaid) → **Lunas** (once payment is recorded). Partial payments show **Kurang bayar**. |
| Alert | Still unpaid **more than 3 days after the due date** → red on the dashboard + included in the daily email. |
| History | Every invoice and payment is kept forever. Nothing is deleted, only voided with a reason. |
| Room move | The current stay ends and a new one starts in the new room on the **agreed date**, which becomes the new due day. The deposit carries over. Unpaid future rent in the old room is cancelled. A credit for an overlapping paid period is entered by hand, as agreed. |
| Notice | Moving out needs at least 1 month's notice (Tata Tertib §2). The notice date and planned end date are recorded, and the room shows as "free soon". |
| Keys | 2 keys given (room + wardrobe safe), and the return date is recorded at move-out (Tata Tertib §1). |

## 5. Payment confirmation and the family WhatsApp group

1. A tenant transfers and sends proof.
2. You or your dad tap **Tandai lunas**. The amount is filled in; enter the transfer date, plus optionally the sender name and a screenshot.
3. The site updates the status, remaining amount, next due date and reports.
4. **Bagikan ke grup** opens WhatsApp with this message. You pick your family group:
   > ✅ Pembayaran diterima
   > Kamar 2-3 · Siti Aminah
   > Sewa periode 14 Jan – 13 Feb 2027
   > Rp2.100.000 via transfer, tgl 14 Jan 2027
   > Status: LUNAS · Jatuh tempo berikutnya: 14 Feb 2027
5. **Ingatkan via WA** on a late row opens a chat with that tenant:
   > Halo Kak {nama}, ini pengingat sewa kamar {kamar} Kost Aqlan periode {periode} sebesar Rp{sisa}, jatuh tempo {tanggal}. Mohon transfer ke {bank} {no_rek} a.n. {nama_rek} dan kirim bukti transfernya ya. Terima kasih 🙏

## 6. Bill Bulanan (building bills)
- Four standing bills: Listrik gedung (PLN), Internet IndiHome, Air PAM, Gaji penjaga kos. You can add more, such as "lainnya".
- Each month the app creates a row for each bill.
  - Fixed amounts (IndiHome, salary) are filled in automatically.
  - Variable ones (electricity, water) wait for you to enter the amount.
- Mark a bill paid with a date and an optional receipt photo. Unpaid bills past their due date show on the dashboard.
- **Amounts and due days are left empty on purpose.** The owner will know them after the first month of operation. Until then, each new bill row shows "isi nominal" (fill in the amount), and the dashboard keeps a reminder card until every standing bill has a due day.

## 7. Fasilitas & Inventaris
- **Facility types:** the standard list in §3, one item per room in all 13 rooms (260 items), plus shared-area items: drying room/storage, shared fridge, WiFi router, CCTV.
- **Checklist per room:** tap through the items and set each condition: **tersedia** (OK), **rusak** (broken), **perlu perbaikan** (needs repair), **perlu penggantian** (needs replacing).
- **History per item:** purchase, check, repair or replacement, each with a date, cost and note. A replacement updates the item's purchase date.
- Repair and replacement costs go into the finance report automatically. Don't also enter them as bills, or they'll be counted twice.
- Useful at move-out: run the room checklist, and if damage was caused by the tenant (Tata Tertib §8), deduct it from the deposit with a reason.

## 8. Laporan Keuangan
Per calendar month, counting money when it actually came in or went out:
- **Income:** rent, guest fees, other charges, forfeited DPs, and the part of a deposit kept at move-out.
- **Expenses:** building bills paid, plus repair/replacement costs.
- **Net** = income − expenses.
- **Arrears (tunggakan):** the total of all Terlambat amounts, with a per-tenant list.
- **Deposits held:** the money you owe back.

## 9. Alerts (dashboard + email)
- **Dashboard:** always shows Terlambat >3 days, bills due, and items needing repair.
- **Daily email, 07:00 WIB**, only when there's something to report. It goes to you and your dad and lists:
  - tenants late more than 3 days (room, name, amount, days late)
  - bills due within 3 days or overdue
- How it runs: a free scheduled job inside Supabase (Supabase Cron) runs every morning. It creates any due invoices and monthly bill rows, then sends the email through the Resend free plan. The Resend key is stored in Supabase's encrypted secret store (Vault), not in the website. No paid service needed. Medium confidence on the free limits; I'll check them when we build this slice.

## 10. Build slices
1. **Login.** Email + password, invite-only, sign-up off (built: Slice 1). Email codes and "forgot password" come with the email slice, because new free Supabase projects cannot customise auth emails without custom SMTP.
2. **Data Kamar.** Room grid, room info, settings (prices, bank account) (built: Slice 2, with the Aqlan brand look: teal, gold, cream, logo).
3. **Penghuni and move-in** (built: Slice 3, 2026-12-20; database moved to Supabase Singapore the same day). Owner-only: add tenant, cancel booking, room move, move-out. Staff may edit tenant details and check in. "Penghuni lama" records months already due and the deposit as paid (opening balance). DP payments are recorded in Slice 4.
   - Tenant data and documents.
   - Booking (creates month-1 rent and the deposit invoice), recording the DP.
   - Move-in check: KTP verified, plus marriage book and husband's KTP for pasutri.
   - Room move, cancel booking, move-out with deposit refund.
4. **Pembayaran Kos.** Invoices, Tandai lunas, history, WhatsApp buttons (built: 2026-12-20). Staff and owners record payments (partial allowed, DP shortcut on a booking's first bill, optional proof photo in the private bucket). Only owners void a payment, with a reason; payments can't be edited or deleted (database guards, migration 0007). Rent bills appear 7 days before they fall due.
5. **Dashboard** (built: 2026-12-20). Occupancy, this month's income (rent and other charges; deposits shown apart), tunggakan (all Terlambat amounts), the Terlambat list with WA reminders, and bills due in the next 7 days. Building bills and repairs join the dashboard in Slices 6 and 7.
6. **Bill Bulanan** (built: 2026-12-20). Month view with previous months, fill in amount and due date, Catat lunas with date and optional receipt photo, one-off bills (staff and owners). Owners manage the standing bills (usual amount, due day, active) and can undo a lunas or delete a one-off. A paid bill can't be changed and dates can't be in the future (migration 0009). The dashboard shows bills paid this month, what's left after bills, and building bills due within 7 days or late.
7. **Fasilitas & Inventaris** (built: 2026-12-20). Overview of what needs action and every room with its last check; a checklist page per room and for the shared area. Tap a condition to record a check, "Tandai semua sudah dicek" for a whole room, and a repair/replacement/purchase with date and cost (counted as an expense in the finance report). Owners add extra items. Condition changes only through events, so every change has history; dates can't be in the future (migration 0010). The dashboard shows a notice while anything needs repair.
8. **Laporan Keuangan** (built: 2026-12-20). Year strip (income, expenses, net, deposits held), paired income/expense bars per month, a month's detail lines (money in, money out), a copyable WhatsApp summary, current arrears per bill, and deposits held per tenant (actually paid, following room moves). "Unduh CSV" gives the year's money lines (semicolon-separated for Indonesian Excel, formula-safe).
9. **Daily email alerts** (built: 2026-12-20). Every day at 07:00 WIB (Netlify scheduled function netlify/functions/daily-alert.mts, 00:00 UTC) the route /api/alerts/daily emails the addresses in Pengaturan: rent late beyond the grace days and building bills past due. No email when nothing is late. The job uses no Supabase secret key: daily_alert_claim() checks a password (ALERT_SECRET, only its hash in the private schema) and claims the day in alert_log, so it never sends twice (migration 0013). Owners can send a test email from Pengaturan. Sent through Resend; until the domain is verified there, Resend only delivers to the Resend account's own address.
10. **English / Indonesian switch** (built: 2026-12-20; tab titles, database messages and English names for facility types and standing bills added the same day, migration 0012). ID/EN buttons in the header (and on the login page) set a cookie per browser; Indonesian is the default. Every page, form and error message follows it. Not translated on purpose: WhatsApp messages, recaps and the daily email (the family reads Indonesian), the CSV export, and free text people type (tenant names, notes, one-off bill names). Facility types and standing bills have an English name (editable for bills).

11. **Light and dark theme** (built: 2026-12-21). Quieter look: neutral greys instead of cream, a white summary card, rectangular buttons, gold only as a small accent. Dark theme follows the phone's setting; a three-way switch (phone / light / dark) sits in the desktop sidebar, the phone's More menu and the login page, saved per browser. Colours live in globals.css as light and dark sets; buttons, the sidebar and danger buttons use named roles (brand, chrome, danger) so they read right in both.

12. **Facility photos** (built: 2026-12-21). The 24 standard facility types show a catalogue-style product photo (made with Figma AI, 512px WebP in public/facilities, about 5 KB each) instead of the drawing; a real photo the owner uploads still comes first, and new types without a photo keep the drawing. Photos are dimmed slightly in dark mode.

13. **Owner requests, 2026-12-21** (migration 0014).
   - Standing bills carry a customer number and account name (e.g. IndiHome for Kost Aqlan), shown with a copy button on the month's bill.
   - Each room has its prepaid electricity meter number (Fasilitas → Token listrik, and on the room's meter card) with a copy button, for topping up tokens.
   - Facility conditions are Baik / Perlu perbaikan / Perlu diganti ("Rusak" removed and refused by the database). Repairs are recorded only for the AC: service every N months (Pengaturan, default 6), with the technician's WhatsApp button; Fasilitas lists every AC with its next service.
   - Shared items: helm rack, CCTV, large rubbish bin, cleaning supplies, fridge, WiFi. The drying area is per room.
   - Kamar & Penghuni lists each tenant's rent due day.
   - Staff (cleaning) have no access to money: bills, payments, building expenses and transfer proofs are owner-only in the database; in the app every tab stays visible but amounts are blurred stand-ins (the real figures are never sent to their browser).
   - Phone: Log out moved to the bottom of the More menu (and the sidebar); the phone bottom bar shows Fasilitas instead of Pembayaran for staff; facility item cards are compact rows on phones.

Slices 1–5 replace your current notebook and WhatsApp-group routine. Slices 6–9 add what you don't track yet.

## 11. Setup reminders and still open

**Built-in setup checklist.** Until each item is done, the dashboard shows a yellow "Lengkapi pengaturan" (finish setup) card at the top:
- [ ] **Bank account** (bank name, account number, account holder) in Settings. The WhatsApp reminder and confirmation messages need it. Enter it in the app, not in chat.
- [ ] Email addresses for the daily alert (you and your dad).
- [ ] Amount and due day of each building bill (after the first month).

**Domain.** A domain name can't contain a space, so "Aqlan Residence" becomes one of these:

| Domain | Status (checked 2026-12-20) | Note |
|--------|------------------|------|
| **aqlanresidence.com** | Available | Recommended: short and familiar. About USD 12/year (~Rp200rb) at one registrar; prices vary. **Paid: your decision.** |
| aqlan-residence.com | Available | The hyphen is easy to forget when saying it aloud. |
| aqlanresidence.id / .my.id / .co.id | Not checked (the lookup tool doesn't cover .id) | .id needs a KTP to register, and .co.id needs company papers. Medium confidence; check with an Indonesian registrar. |

The app would live at `app.aqlanresidence.com` (or `kelola.`). The alert emails would come from an address like `notifikasi@aqlanresidence.com`.

**Still open:** the bill amounts and due days (after the first month), and buying the domain.

## 12. Security (unchanged)
- RLS on every table. Anonymous users get nothing.
- Roles can only be set in the SQL editor.
- Private buckets.
- No service-role key in the website.
- Secrets only in environment variables or Supabase Vault.
- Run Security Advisor after each migration.

Schema: `supabase/migrations/0001_init.sql`, `0002_seed_rooms.sql`, `0003_bills_inventory_reports.sql`. All three were tested together in a local Postgres on 2026-12-20, but haven't been applied to a real Supabase project yet.
