# An owner deletes their own account

Akun saya → Hapus akun. Owners only; not Kozin's founding kos.

1. Why? Each reason shows what may solve it (Free plan, backup, two-step sign-in). "Sulit dipakai" and "Alasan lain" have a message box instead: it goes to info@kozin.id by email, and a reply goes to the owner. It is optional and not stored in the app.
2. What goes with it, in the owner's own numbers, each ticked: tenants living there, deposits held, unpaid bills, paid days left, other logins.
3. The name of the kos, then a popup.

Nothing is deleted then: `private.closing` holds a date 14 days ahead. Everything works as before, a red bar says so on every page, one tap cancels, and a backup is open to every plan. Every owner gets an email at once and 3 days before, so someone else with the phone can't do it quietly.

On the day, `netlify/functions/close-account.mts` calls the Edge Function `close-account`: files first, then `close_finish()` removes every table with a `property_id`, the staff and owner logins, and the kos, all or nothing. What stays: `private.closed_accounts` (no names; reason and plan payments, for bookkeeping). The encrypted backups of Kozin itself can still hold the data until they are deleted (privacy policy).

Refused while a subscription payment is being processed. Leaving is never hidden or blocked for good: the PDP Law gives people the right to have their data deleted. For the lawyer: is a 14-day wait fine for owners who want it gone sooner (they can write to info@kozin.id)?

## One switch, for Kozin's owner
Akun saya → Antrean pendaftar → "Pemilik bisa menghapus akunnya" (0092, `set_close_open`). It is `private.close_switch.live`, off by default.
- Off: no button for owners, `close_ask()` refuses, no emails, nothing is deleted. The page (also found by search in Pengaturan) points to info@kozin.id: emailed requests still have to be honoured (PDP Law).
- On: asking works and the nightly job deletes. Whoever asked before it was turned off gets at least 3 more days and the email about it.

Before turning it on: migrations 0090 to 0092, the Edge Function `close-account` and the site must be in place.
