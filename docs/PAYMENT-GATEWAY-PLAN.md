# Automatic payments: plan (draft v1, 2026-12-23)

Status: **steps B–D are built and tested against a stand-in Midtrans on this computer. Not applied to the live database, not tried in the real sandbox, not deployed.**

Different from the plan below:
- No `payment_links` table. The link is the bill's id plus a signature made with `GATEWAY_SECRET`, so nothing extra is stored. Changing that secret makes every old link stop working.
- The payment function is `gateway_settle`; "Perlu dicek" is `gateway_orders.review_reason`.
- Sandbox payments never change a real bill.
- QRIS is offered up to Rp600.000.
- **Not built yet:** Midtrans fees in the report, and automatic payments in the daily email.

Tests: `npm test` (rules) and, after a build that points at the stand-in, `npm run test:bayar` (whole flow; see tests/flow.mjs).
Goal: a tenant taps a link, pays, and the bill turns "Lunas" by itself. No checking transfers, no marking paid by hand.

## 0. Bad news first

| # | Issue | What the plan does | Confidence |
|---|-------|--------------------|------------|
| 1 | **Your money arrives later.** A direct transfer is in your account the same day. Midtrans lets you withdraw about 3 business days after a payment. | Turn on automatic withdrawal. Keep direct transfer as an option. | High (Midtrans docs) |
| 2 | **It costs money per payment**, and you may not add the QRIS fee to the tenant's bill: Bank Indonesia forbids it. | Offer virtual account (VA) for rent, where the fee is flat. See §2. | High (Bank Indonesia) |
| 3 | **Other owners' rent must not pass through your Midtrans account.** Collecting money for others is likely a licensed activity. | When Kozin is sold, every owner connects their own Midtrans account. | Medium; ask Midtrans or a lawyer |
| 4 | **A bug here marks unpaid rent as paid**, or misses a payment. | Verify every message from Midtrans twice, never count one twice, and test in the sandbox first. See §4. | High |
| 5 | The link and webhook need a live address, so this needs a `/deploy`. | Build and test locally now; go live after the deploy. | High |

## 1. What to prepare for Midtrans

Register for **your own kos first**, not for Kozin subscriptions. The two are different businesses: rent is a kos; subscriptions are software.

**Documents (individual)**
- KTP, clear photo, not expired or cut off.
- NPWP. Midtrans' document page lists it for individuals; its sign-up page asks for it only for card payments. Have it ready.
- A bank account in the same name as the KTP (matching names is my advice; I found no written rule).

**Business details**
- Business name: Kost Aqlan Kemayoran, address, category (kos / property rental).
- Business email: `info@kozin.id` works. You need to be able to receive mail there.
- A phone number with WhatsApp: Midtrans follows up by email and WhatsApp within 3 business days if something is missing.
- A link that shows the business, with **room prices in rupiah, what is included, and contact details**. Midtrans accepts a website, Instagram or marketplace page, or a product catalogue.
  - Don't submit kozin.id for this: it sells software, and the page must match the business you register.
  - If you only submit a catalogue, you get VA from Permata, BNI, BRI and Mandiri plus QRIS and GoPay. **No BCA.** If your tenants use BCA, submit an Instagram page or website instead.

**Ask Midtrans before you sign up**
1. Is a kos (monthly room rental) an accepted category for an individual?
2. Are BCA VA and QRIS both available to an individual, and how long does each take?
3. For the future: can each kos owner connect their own account to one app (Kozin)?

You enter the KTP, NPWP and bank details yourself, in Midtrans' dashboard. Never put them in chat.

## 2. What it costs

From midtrans.com/id/biaya, 2026-12-23. Transfer fees exclude VAT (PPN); 11% is assumed here.

| Method | Fee | On Rp2.100.000 rent |
|---|---|---|
| **Virtual account** | Rp4.000 + PPN | **about Rp4.440** |
| QRIS | 0,7% | Rp14.700 |
| DANA / OVO | 1,5% | Rp31.500 |
| GoPay / ShopeePay | 2% | Rp42.000 |
| Card | 2,9% + Rp2.000 | Rp62.900 or more |

- QRIS is cheaper only below about Rp630.000. So: **VA for rent and deposits, QRIS for small bills** (guest nights, late fees). Leave the rest off.
- 13 rooms × 1 VA payment a month = about **Rp58.000 a month**.
- No setup fee, and withdrawing to your bank is free (minimum Rp10.000; automatic from Rp50.000).

## 3. How it works for the tenant

1. The bill's WhatsApp message carries a private link, `kozin.id/bayar/<random code>`.
2. The page shows the kos, room, period and the amount left. It shows no KTP, phone number or other bills, and only a shortened name.
3. The tenant picks a bank or QRIS and pays on Midtrans' own page. Kozin never sees card or bank details.
4. Midtrans tells Kozin. The bill becomes "Lunas", and the page shows a receipt.
5. You see "Dibayar lewat BCA VA, 14.02" on the bill. The daily email lists yesterday's automatic payments.

Direct transfer and cash still work as today, marked by hand.

## 4. How it stays correct

- **Signature:** Midtrans signs each message with SHA512(order_id + status_code + gross_amount + server key). A wrong signature is refused.
- **Second check:** Kozin then asks Midtrans directly for that payment's status and trusts only that answer.
- **Never twice:** each Midtrans payment can be saved once (unique in the database). Midtrans can repeat a message; the repeat changes nothing.
- **Only `settlement` counts as paid.** `pending`, `expire`, `deny` and `cancel` don't.
- **Paid twice, or the amount changed meanwhile** (you marked cash while the tenant paid online): nothing is thrown away. It goes to a "Perlu dicek" list on the Dashboard.
- **A missed message:** the hourly job asks Midtrans about links that are still open.
- **Link amounts are locked when the tenant starts paying.** A new link replaces an old one if a late fee is added.
- The server key lives only in Netlify's environment variables, never in the browser or the code.

## 5. Database (needs your OK before I apply it)

```sql
payment_links  (id, invoice_id, token_sha256 unique, created_at, revoked_at)
gateway_orders (order_id pk, invoice_id, amount bigint, status, method, transaction_id unique,
                fee bigint, paid_at, payment_id, needs_review boolean, created_at)
```
- `payments.method` gains `gateway`; `payments.recorded_by` may be empty for automatic payments.
- One function, `record_gateway_payment(...)`, is the only way in. It uses the existing payment rules (no overpaying, no paying a void bill).
- Row level security on both tables: owners read, nobody writes directly.
- Midtrans fees show in the report as a cost, "Biaya pembayaran online".

## 6. Steps

| Step | Who | Needs |
|---|---|---|
| A. Ask Midtrans the 3 questions, register, upload documents | You | KTP, NPWP, a business link |
| B. Database tables and payment function, with tests | Claude | Your OK on §5 |
| C. Payment page, link in WhatsApp messages, webhook | Claude | Free sandbox keys, no approval needed |
| D. Sandbox test: paid, expired, repeated message, wrong signature, paid twice | Claude, then you click through | Step C |
| E. `/deploy`, then set the webhook address in Midtrans | You | The other pending work checked |
| F. Go live with **one real bill of a small amount**, then one tenant, then everyone | You | Midtrans approval |

B to D don't depend on Midtrans' approval, so they can start now. The approval is the part nobody can speed up.

## 7. Later, not in this plan
- Charging owners for Kozin Basic/Pro: a second Midtrans registration as a software business. The terms and privacy policy must be final first.
- **The Pro card's "small fee per online payment": don't add it to QRIS payments made by tenants** (see §0, row 2). Charge the kos owner instead.
- Automatic WhatsApp reminders (paid WhatsApp API).

## 8. Decisions for you
1. VA + QRIS only, as in §2? (Recommended.)
2. Who carries the Rp4.440: you? (Recommended: simplest, and about Rp58.000 a month in total.)
3. May a tenant pay part of a bill online? (Recommended: no, full amount only. Partial payments stay manual.)

Sources: midtrans.com/id/biaya · midtrans.com/passport · docs.midtrans.com (legal documents, website criteria, withdrawal, HTTP notifications) · bi.go.id (MDR QRIS). Read 2026-12-23.
