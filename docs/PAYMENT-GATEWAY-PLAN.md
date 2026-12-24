# Kozin subscriptions through Midtrans (v2, 2026-12-23)

Midtrans is for **kos owners paying Kozin** for Basic, Pro or Juragan. Tenants keep paying rent straight to their kos owner. (v1 of this document planned tenant payments; the owner corrected that on 2026-12-23. That version is in commit 668f214.)

Status: **built and tested against a stand-in Midtrans on this computer. Migration 0057 and the server password are on the live database since 2026-12-24. The three sandbox keys work (2026-12-24): a real sandbox QRIS payment was started, paid, checked and its signature verified. Not yet tried through the Langganan page itself, not deployed.**

## 0. Bad news first

| # | Issue | What to do | Confidence |
|---|-------|------------|------------|
| 1 | **Nobody can subscribe yet.** Sign-up for other owners is on hold, and the database holds one kos (yours, free of charge). | Build docs/MULTI-OWNER-PLAN.md before opening payments. | High |
| 2 | **Paying doesn't unlock or lock anything yet.** Room and staff limits, read-only after expiry and the 14-day trial are part of the multi-owner work. | Same. | High |
| 3 | **Midtrans will look at kozin.id** (checklist in section 1). The terms, refund and privacy pages are written but still say "draft", without your legal name and address, and none of it is deployed. | Finish and deploy before registering. | High |
| 4 | **It doesn't renew by itself.** QRIS and virtual accounts can't be charged automatically, so owners pay again every month or year. | Reminders before the end date: not built. Yearly plans need fewer. | High |

## 1. Registering at Midtrans

Register **Kozin, a software subscription**, not your kos.
- KTP, NPWP, and a bank account in the same name. You enter these yourself, never in chat.
- Business email `info@kozin.id`, a WhatsApp number, and the link `https://kozin.id`.
- Ask first: is a monthly software subscription accepted for an individual? Are QRIS and BCA virtual account available, and how long does each take?

What Midtrans checks on the website:

| Requirement | Where | Status |
|---|---|---|
| Reachable, describes the product | Home page: features, plans, FAQ | Done |
| **Buyers can order** | Langganan page, after login | **Not met: nobody else can sign up yet** |
| Terms, and refund and return policy | `/ketentuan`, `/pengembalian-dana` | Written, still a draft |
| Business contact | Bottom of every public page | Done; legal name and address missing |
| Prices in Rupiah | Home page, Langganan, terms | Done |
| Payment page not on another website | Midtrans' window opens on top of the Langganan page (snap.js) | Done; not tried with the real Midtrans |

The terms follow Midtrans' "Digital Goods" template (2017). Left out on purpose: changing terms or prices without notice, closing accounts at will, and unlimited indemnity, because Indonesian consumer law (UU 8/1999, article 18) restricts one-sided clauses. That template has no refund clause, so the refund policy is Kozin's own; its numbers are `SITE.refund` in src/lib/site.ts. A lawyer should check both.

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
2. Midtrans' payment window opens on top of the page; the owner never leaves kozin.id. Kozin sends the order number, amount and plan name, no personal data.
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
| Free Midtrans account and the three **Sandbox** keys in `.env.local` (below) | Done 2026-12-24 |
| Try a sandbox payment from the Langganan page | You and Claude |
| NIB, PSE registration and a lawyer check, then `final: true`; see LEGAL-REVIEW.md (refund rules approved 2026-12-24) | You |
| Register Kozin at Midtrans | You |
| Renewal reminders (sign-up, limits, trial and read-only are built; see MULTI-OWNER-PLAN.md) | Claude, when you say so |
| Deploy; set the notification address to `https://kozin.id/api/midtrans/notification` | You |
| Production keys (three), `GATEWAY_SECRET` and `MIDTRANS_PRODUCTION=true` in Netlify, then one small real payment | You |

**The three keys.** dashboard.midtrans.com, switch to **Sandbox**, then Settings → Access Keys → Payment:

- `MIDTRANS_SERVER_KEY`: "Generate server key". Permissions: Snap Checkout **Write**, Core API **Read**, Expire transaction **Write**, the rest None. Shown only once.
- `MIDTRANS_CLIENT_KEY`: eye icon next to Client Key.
- `MIDTRANS_SIGNATURE_KEY`: eye icon next to Signature Secret Key. Separate since 28 October 2026; without it, payment messages are refused and payments only show up through the hourly check.

If starting or checking a payment gives "Midtrans 403", the server key lacks a permission.

Tests: `npm run test:all` or /autotest.
