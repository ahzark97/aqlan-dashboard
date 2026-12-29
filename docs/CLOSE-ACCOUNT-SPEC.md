# An owner deletes their own account

Akun saya → Hapus akun. Owners only; not Kozin's founding kos.

1. Why? Each reason shows what may solve it (Free plan, backup, two-step sign-in, contact).
2. What goes with it, in the owner's own numbers, each ticked: tenants living there, deposits held, unpaid bills, paid days left, other logins.
3. The name of the kos, then a popup.

Nothing is deleted then: `private.closing` holds a date 14 days ahead. Everything works as before, a red bar says so on every page, one tap cancels, and a backup is open to every plan. Every owner gets an email at once and 3 days before, so someone else with the phone can't do it quietly.

On the day, `netlify/functions/close-account.mts` calls the Edge Function `close-account`: files first, then `close_finish()` removes every table with a `property_id`, the staff and owner logins, and the kos, all or nothing. What stays: `private.closed_accounts` (no names; reason and plan payments, for bookkeeping). The encrypted backups of Kozin itself can still hold the data until they are deleted (privacy policy).

Refused while a subscription payment is being processed. Leaving is never hidden or blocked for good: the PDP Law gives people the right to have their data deleted. For the lawyer: is a 14-day wait fine for owners who want it gone sooner (they can write to info@kozin.id)?

## Switching on
1. Migrations 0090 and 0091. 2. Deploy the Edge Function. 3. Deploy the site. 4. `update private.close_switch set live = true;` Until step 4 nothing is deleted, only counted: do it before the first date passes.
