# Services (layanan) — spec v0.1, 2026-12-22

Two kinds of service, both picked from a dropdown. AC service stays as it is
(technician and interval in Pengaturan, schedule from the AC items).

## 1. Building upkeep (perawatan gedung) — money out

Examples (dropdown presets, plus "lainnya" for a custom name):
kuras toren, pest control, perbaikan listrik, perbaikan pipa / ledeng, cat kamar.

- Owner adds a service in Pengaturan → "Penjaga & servis": name, vendor name,
  vendor WhatsApp, and optionally "ulang tiap N bulan" (kuras toren 6, pest
  control 3). Plumbing and electrical usually have no repeat.
- Fasilitas shows "Servis gedung": each repeating service with its last date
  and next date; due or overdue ones are marked, with a WhatsApp button.
- "Catat servis" (owner): pick the service, date, room or whole building,
  cost (0 allowed), note. A cost above 0 becomes an expense with category
  `perawatan`, paid on that date, so it lands in Pengeluaran in Laporan.
  Don't also enter it in Bill Bulanan.

## 2. Tenant services (layanan penghuni) — billed through Kozin

Examples (presets with a unit): isi galon (galon), isi gas (tabung),
laundry kiloan antar-jemput (kg), deep cleaning kamar (kali).

- Owner sets each service's price per unit in Pengaturan. No price is ever
  pre-filled; the owner types it.
- Room page, current tenant: "Tambah layanan" — pick the service, quantity
  (kg may be 0.5 steps), date, note. Staff (penjaga) can record it too, like
  guest nights; staff never see amounts.
- It creates a bill (invoice kind `service`) due that day, e.g.
  "Laundry kiloan 4 kg, 22 Des 2026". It appears in Bayar, in WhatsApp
  reminders and, once paid, as income ("Layanan") in Laporan.
- The penjaga's share is not tracked in v1; pay it as before (Bill Bulanan).

## Schema (migrations 0037, 0038)

```
0037: alter type invoice_kind     add value 'service';
      alter type expense_category add value 'perawatan';

services
  id uuid pk
  kind text            'upkeep' | 'tenant'
  name text            2–60 chars
  vendor_name text     ≤ 80, optional
  vendor_phone text    62…, optional
  repeat_months int    1–60, upkeep only, optional
  unit_price bigint    > 0, tenant only, required for tenant
  unit_label text      ≤ 20, tenant only, required for tenant
  active bool          default true (hidden from dropdowns when false)
  sort int, created_at

service_jobs
  id uuid pk
  service_id  → services (restrict)
  done_on date
  room_id     → rooms (set null)        upkeep: room, or null = whole building
  tenancy_id  → tenancies (restrict)    tenant jobs
  quantity numeric(6,1) > 0             tenant jobs
  amount bigint ≥ 0
  invoice_id  → invoices (restrict)     tenant jobs
  expense_id  → expenses (set null)     upkeep jobs with a cost
  note ≤ 120, created_by, created_at
```

RLS: both tables readable by staff (`is_staff()`), written by owners only.
`record_service_job(service, tenancy, date, quantity, note)` is SECURITY
DEFINER with an `is_staff()` check (same pattern as `record_guest_stay`), so
the penjaga can bill a tenant service without write access to invoices.
`record_upkeep_job(service, date, room, cost, note)` is SECURITY INVOKER,
owner only, and writes the expense and the job together.
