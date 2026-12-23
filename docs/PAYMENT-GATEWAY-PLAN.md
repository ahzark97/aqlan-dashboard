# Kozin subscriptions through Midtrans (v2, 2026-12-23)

Midtrans is for **kos owners paying Kozin** for Basic, Pro or Juragan. Tenants keep paying rent straight to their kos owner. (v1 of this document planned tenant payments; the owner corrected that on 2026-12-23. That version is in commit 668f214.)

Status: **built and tested against a stand-in Midtrans on this computer. Not applied to the live database, not tried in the real sandbox, not deployed.**

## 0. Bad news first

| # | Issue | What to do | Confidence |
|---|-------|------------|------------|
| 1 | **Nobody can subscribe yet.** Sign-up for other owners is on hold, and the database holds one kos (yours, free of charge). | Build docs/MULTI-OWNER-PLAN.md before opening payments. | High |
| 2 | **Paying doesn't unlock or lock anything yet.** Room and staff limits, read-only after expiry and the 7-day trial are part of the multi-owner work. | Same. | High |
| 3 | **Midtrans will look at kozin.id.** It needs prices, contact details, terms and a refund rule. The terms and privacy pages are drafts without your legal name and address. | Finish them before registering. | Medium |
| 4 | **It doesn't renew by itself.** QRIS and virtual accounts can't be charged automatically, so owners pay again every month or year. | Reminders before the end date: not built. Yearly plans need fewer. | High |

## 1. Registering at Midtrans

Register **Kozin, a software subscription**, not your kos.
- KTP, NPWP, and a bank account in the same name. You enter these yourself, never in chat.
- Business email `info@kozin.id`, a WhatsApp number, and the link `https://kozin.id`.
- Ask first: is a monthly software subscription accepted for an individual? Are QRIS and BCA virtual account available, and how long does each take?

## 2. What it costs

From midtrans.com/id/biaya, 2026-12-23; 11% VAT on the transfer fee is assumed.

| Plan | QRIS (0,7%) | Virtual account (Rp4.000 + VAT) |
|---|---|---|
| Basic, 1 month, Rp49.000 | **Rp343** | Rp4.440 (9%) |
| Pro, 1 month, Rp79.000 | **Rp553** | Rp4.440 |
| Juragan, 1 month, Rp149.000 | **Rp1.043** | Rp4.440 |
| Basic, 1 year, Rp490.000 | **Rp3.430** | Rp4.440 |
| Pro, 1 year, Rp790.000 | Rp5.530 | **Rp4.440** |
| Juragan, 1 year, Rp1.490.000 | Rp10.430 | **Rp4.440** |

So: up to Rp600.000 the page offers QRIS and GoPay (GoPay may cost 2%); above that, bank virtual accounts. Kozin carries the fee; Bank Indonesia forbids adding the QRIS fee to the price.

## 3. How it works

1. The owner opens Settings → Langganan, picks month or year and a plan. The button appears only once the keys are set.
2. They pay on Midtrans' page. Kozin sends the order number, amount and plan name, no personal data.
3. Midtrans tells Kozin, and the plan is active until the new end date.
- Renewing early adds to the days left. Switching plans converts the days left by price (20 days of Basic = 12 days of Pro).
- Juragan is ready but not for sale while `soon: true` in src/lib/site.ts.
- Prices come from src/lib/site.ts, the same list the landing page shows.

## 4. How it stays correct

- Each message's signature is checked, then Midtrans itself is asked for the status. Only `settlement` counts.
- One payment counts once. A repeated message changes nothing.
- A wrong amount or a refund is flagged in `subscription_orders.review_reason` and sent to Sentry. A refund does not shorten the plan by itself.
- Missed messages are found by the hourly job, or when the owner opens the page.
- Test payments never change a plan.
- Starting a payment needs a signed-in owner and the server's password, so nobody can set their own price.

Database: `supabase/migrations/0057_subscriptions.sql` (`subscriptions`, `subscription_orders`, five functions). Owners can read their own rows; nobody writes directly. When other owners join, `current_subscription_id()` is what changes.

## 5. Steps left

| Step | Who |
|---|---|
| Approve migration 0057 on the live database | You |
| Free Midtrans account; put the **Sandbox** server key in `.env.local` | You |
| Try a sandbox payment from the Langganan page | You and Claude |
| Finish terms and privacy, register Kozin at Midtrans | You |
| Sign-up, limits, trial, read-only, renewal reminders | Claude, when you say so |
| Deploy; set the notification address to `https://kozin.id/api/midtrans/notification` | You |
| Production key and `MIDTRANS_PRODUCTION=true`, then one small real payment | You |

Tests: `npm test` (rules) and `npm run test:bayar` (whole flow; see tests/flow.mjs).
