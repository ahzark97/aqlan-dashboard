# Juragan: many properties in one account

Owner, 30 Dec 2026: a kos and a kontrakan in one account comes with Juragan:
"two kos 6 kontrakan, or 4 kos 4 kontrakan, any mixture of that (max 8). 1
account many properties."

Status, 30 Dec 2026: steps 1 and 2 (migrations 0098 and 0099) are live in the
database. The button of step 2 comes with the next deploy. Step 3 (0100) is built
and tested, not in the live database yet. The rest is a plan.

## Rules
- One login, up to 8 properties. Any mix of kos and kontrakan; the kind is
  chosen per property and only the total counts.
- A property is one location. A kontrakan with 12 houses is 1 of the 8, not 12.
  Rooms and houses have no limit, as in Pro.
- Each property keeps its own rooms, tenants, bills, prices, bank account, house
  rules, messages, staff and backup. Nothing is shared by accident.
- Pro and Free stay at 1 property.
- One subscription pays for all of them.

## Today
A login belongs to exactly one property (`profiles.property_id`). Everything asks
`current_property_id()`, about 110 places in the migrations, and every table with
`property_id` is closed to other properties. So the pages and rules can stay as
they are: only the answer to "which property?" has to change.

## How
1. `profiles` stays as it is: a person's first property and their role there.
   `private.memberships` holds only the extra ones (0098). Nothing is copied, so
   nothing can get out of step, and with that table empty everything is as before.
   `private.people` shows both together.
2. The app sends the chosen property with every request, in the header
   `x-kozin-kos`. No header: the first property. A property the person doesn't
   belong to: no access at all, never quietly another one. Kept per browser, so a
   phone and a laptop can each have another property open.
3. `private.me()` answers who is asking, where, with which role. The helpers
   `current_property_id()`, `is_owner()`, `is_staff()`, `manages()`,
   `sees_finance()` and `sees_tenants()` all read it.
4. One property is the main one and its subscription is what is paid (0100). The
   others `follow` it and carry a copy of its plan and dates, kept right by a
   trigger, so everything that asks for a property's plan works as before.

## What could go wrong
- **Saving in the wrong property.** Two properties can both have a room 1-2. A tab
  still open on A while the browser moved to B must never save into B. Every tab
  sends the property it shows with each request (`x-kozin-page`, lib/properties.ts),
  so it keeps working in A; a newly loaded page follows the cookie.
- **Deleting one property must not delete the login.** Done in 0098: the login
  moves to another property first (`private.move_home`).
- Files (ID photos, logo, receipts): since 0099 the access follows from the folder
  a file is in and the person's role at that property, not from what is on screen.
- Emails: one per person, not one per property.
- A staff member working at two properties: one login, a role per property.
- The plan ends: all are read only until the owner pays. With Pro or Free only the
  main property goes on; the owner picks which one in Langganan (`make_main`), at
  most once in 30 days, or one Pro would run them all by turns. Back to Juragan
  opens all of them. Nothing is deleted. The main one is deleted: the oldest other
  one takes over the plan and the paid days.

## Slices, each tested with two and with eight properties
1. Database: memberships, helpers, `close_finish()`. Nobody sees a difference.
2. Switcher beside the kos name, "Tambah properti", the plan limit of 8.
3. The account pays: one subscription for all, what happens when it ends.
4. "Semua properti": money, late rent and empty units of all of them on one screen.
5. Staff per property.
6. Bring in a property that already has its own account.
With step 3 a paid Juragan may add properties too; it isn't for sale until `soon`
goes from site.ts. A property added by mistake can't be removed by its owner yet:
that is the account deletion page, which is switched off.

Then the landing page, prices and FAQ lose "Segera" for this part.

Later, separate: profit sharing with partners, comparing profit between properties.
