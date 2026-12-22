# Kozin: billing and document options (spec v0.2)

Date: 2026-12-22 · Status: v0.2, owner answers folded in (§6). Ready to build, starting with §4 documents. No code or database change yet.

Goal: let any kos owner set due dates, discounts and required documents to match how their own kos works. Kost Aqlan keeps working exactly as it does today; every new option starts at today's behaviour.

## 1. Risks and limits first

| # | Item | What we do | Confidence |
|---|------|-----------|------------|
| R1 | Changing a due-date rule or a discount after bills exist can change amounts tenants have already seen. | Only **unpaid** bills are recalculated. Paid and partly paid bills never change. Every change is logged. | High |
| R3 | Prepaid months plus an early move-out needs a refund rule, or arguments follow. | Decided: prepaid money is not refunded. The "Bayar di muka" screen and the receipt say so before the owner confirms. | High |
| R4 | Making documents optional weakens the couples rule that Kost Aqlan relies on. | Kost Aqlan's current rules become the default settings, so nothing changes unless the owner unticks them. | High |
| R5 | Free-text document names can't be checked by the app. | The app only checks that a file was uploaded and ticked as checked, same as now. | High |

## 2. Due dates

**Decided (owner, 2026-12-22): the due date is always the move-in day.** No kos-wide rule is added. The existing per-tenant change (`set_due_date`, migration 0019) stays for the odd case, such as a tenant who asks to move their date.

## 3. Discounts (promos)

One feature covers all three cases the owner asked for.

| Case | How it's set |
|------|-------------|
| Promo for a tenant already living there (e.g. Ramadan) | On the tenant: "Tambah potongan" → months it covers → amount |
| Promo for everyone at once | Pembayaran → "Promo untuk semua penghuni" → creates the same potongan for every active tenant (each can be removed one by one) |
| Pay N months upfront (new: today a payment can only go to a bill that already exists, and bills are made 7 days ahead) | Pengaturan sets the rules (e.g. 6 months −5%, 12 months −10%). On the tenant: "Bayar di muka" → creates the N bills now with the discount, then one payment covers them. Not refunded if the tenant leaves early |

**Discount types:** a percentage, a rupiah amount off, or a fixed promo price.

**Two discounts in the same month:** only the bigger one applies (owner decision). The bill names the one used.

**First-month promo (existing):** stays as it is for **new** tenants only. The "Ada harga promo di bulan-bulan pertama" checkbox is hidden when "Sudah tinggal sebelum aplikasi dipakai" is chosen; those tenants use the discounts above instead.

**On bills and messages:** each bill shows normal rent, the discount and its name, and the total, e.g. "Sewa Rp1.800.000 · Promo Ramadan −Rp180.000 · Total Rp1.620.000". The WhatsApp reminder uses the total and names the promo.

## 4. Required documents

**Today (hard-coded in the check-in rule, migration 0025):** KTP for every tenant; couples also need the second KTP and a marriage book or KK.

**New:** a checklist in Pengaturan, per tenant type.

| Document | Single | Couple |
|----------|--------|--------|
| KTP penyewa | required (default) | required (default) |
| KTP pasangan | — | required (default) |
| Buku nikah atau KK | — | required (default) |
| KK | optional | optional |
| Other, owner names it (e.g. "Surat keterangan kerja") | off | off |

- Each row can be set to required, optional or off.
- "No documents required" is allowed; the app then shows a one-line warning in Pengaturan.
- The setup guide, the tenant form and the landing page text read from these settings instead of fixed text.
- ID photos are still deleted 3 months after move-out (migration 0023), whatever the settings.

## 5. Schema (proposed)

```sql
-- §3 Discounts
create table rent_discounts (
  id           uuid primary key default gen_random_uuid(),
  tenancy_id   uuid not null references tenancies (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),  -- "Promo Ramadan"
  kind         text not null check (kind in ('percent', 'amount', 'fixed_rate')),
  value        bigint not null check (value > 0),       -- percent 1–100, or rupiah
  from_period  integer not null check (from_period >= 1),
  to_period    integer not null check (to_period >= from_period),
  source       text not null default 'manual' check (source in ('manual', 'campaign', 'prepay')),
  created_by   uuid references profiles (id) default auth.uid(),
  created_at   timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100)
);
alter table rent_discounts enable row level security;   -- owner: all; staff: none (money)

create table prepay_rules (
  months       smallint primary key check (months between 2 and 24),
  kind         text not null check (kind in ('percent', 'amount')),
  value        bigint not null check (value > 0)
);
alter table prepay_rules enable row level security;     -- owner only

-- Bills keep the breakdown so a later change can't rewrite history
alter table invoices
  add column base_amount     bigint,   -- rent before discount
  add column discount_amount bigint not null default 0,
  add column discount_label  text;

-- §4 Documents
create table document_requirements (
  occupant_type text not null check (occupant_type in ('single', 'married_couple')),
  doc_key       text not null,          -- 'ktp_tenant', 'ktp_husband', 'marriage_or_kk', 'kk', 'custom'
  label         text,                   -- only for 'custom'
  level         text not null check (level in ('required', 'optional', 'off')),
  primary key (occupant_type, doc_key)
);
alter table document_requirements enable row level security;  -- owner writes, staff reads
```

- `rent_for_period` applies the single biggest discount covering that month and rounds to Rp1.000.
- The check-in trigger reads `document_requirements` instead of fixed rules.
- Seed rows reproduce today's Kost Aqlan behaviour exactly.
- Each table gets RLS from the start; discounts and prepay rules are owner-only because staff don't see money.

## 6. Owner decisions (2026-12-22)

1. Due date is always the move-in day; no kos-wide rule.
2. Two discounts in one month: the bigger one only.
3. Paid ahead and leaves early: the money is not refunded.
4. Plans: discounts on a tenant in Free; "bayar di muka" suggested for Basic.
5. 2026-12-22: "promo untuk semua penghuni" was built, then removed by the owner (migration 0032).

## 7. Build order (after §6 is answered)

1. Documents checklist (smallest, independent).
2. Discounts on a single tenant, with the bill breakdown and WhatsApp text; hide the first-month promo for tenants who lived there before the app.
3. Promo for everyone.
4. Pay N months upfront.

Each slice: migration, app screens, click-through test on Kost Aqlan data, commit. No deploy without the owner's go-ahead.
