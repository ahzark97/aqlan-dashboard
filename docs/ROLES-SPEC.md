# Staff roles: cleaner, caretaker, admin

Owner's request, 29 Dec 2026: "staff nanti ada cleaner, caretaker, dan admin juga
(most features can be accessed except the most upmost crucial that only the owner
needs). for the feature access you sort it out."

Status, 29 Dec 2026: all three roles and the list of staff changes are live
(0086, 0087).

What differs from the table below, on purpose: moving out, moving rooms, late
fees, deposits and cancelling a booking stay with the owner (money goes back);
an admin can't enter a rent or deposit below the price list; "may see the money"
on an admin means the profit reports.

## Today
One kind of staff. The owner can only choose "may see the money" (read only).

## Who may do what
Read = see it. Do = see and change it.

| Part | Cleaner | Caretaker | Admin | Owner |
|---|---|---|---|---|
| Tasks given to them, with photo of the result | Do | Do | Do | Do |
| Make tasks for others | – | Do | Do | Do |
| Room list and calendar: lived in, booked, empty | Read, no names | Read | Do | Do |
| Before and after photos | Do, same day | Do, same day | Do, same day | Do |
| Facilities: check, report damage | Do | Do | Do | Do |
| Facilities: add or delete items | – | – | Do | Do |
| Tenant's name and WhatsApp | – | Read | Do | Do |
| New tenant, change data, move out | – | – | Do | Do |
| ID, marriage book and signed contract | – | – | Add, not open again | Do |
| Bills: see, send, record a payment | – | – | Do | Do |
| Void a payment, change a bill's amount, discount | – | – | – | Do |
| Return a deposit | – | – | Prepare, owner approves | Do |
| Building costs: record with receipt | – | – | Do | Do |
| Net profit, reports | – | – | – (owner may allow) | Do |
| WhatsApp messages | – | – | Do | Do |
| Posters, tools | Do | Do | Do | Do |
| Prices, bank account, late fee, contract text | – | – | – | Do |
| Staff accounts, subscription, ZIP backup, two-step rules, delete data | – | – | – | Do |

Why these stay with the owner: they change where money goes (bank account), can
hide money that went missing (void, discounts), or take everyone's personal data
out of Kozin (backup, ID photos).

Correction: a caretaker today can also change a tenant's name, WhatsApp,
emergency contact, vehicles and notes, check in a booking, record a guest and
close a room for repairs. 0086 keeps that.

Rent, prices and the bank account (0088, 0089): staff who may not see the money
read the views `stays` and `kos_info`, which have the same columns with every
amount empty; the tables themselves are closed to them. In the app
`sources()` (lib/auth.ts) picks the right one. Order: 0088, then the deploy,
then 0089. Still readable by a caretaker, because they charge or note it: guest
and service prices, monthly fees, parking fees, and what items cost.

## Rules
- The database decides, not the page: every rule above is an access rule on the
  table, tested for all three roles. A hidden button is not protection.
- "See the money" stays as a switch, for the caretaker (read bills) and the admin
  (read reports).
- Everyone who is staff now becomes a caretaker and sees exactly what they see today.
- Payments, voids, deposits and new tenants keep the name of who did it. The admin
  role should not open before the owner can see that list.
- Plans: Pro has 3 staff with these roles. Juragan adds roles per property.

## How
1. 0086: `profiles.staff_role` ('cleaner', 'caretaker', 'admin'; staff now →
   'caretaker'), the same on `staff_invites`, and helper `public.can(part)`.
2. Replace `is_owner()` / `is_staff()` / `sees_finance()` in the policies and
   functions the table above names. About 60 rules; move them in groups:
   cleaner first (only takes away), then admin.
3. Server Actions use the same `can(part)` instead of `role === "owner"` (about 45 places).
4. Menu: cleaner sees Dashboard, Kamar, Fasilitas, Tugas. Admin sees everything
   except Data Kos, Laporan and Pengaturan.
5. Invite form: three cards with one line each on what that person can do.
6. Tests: each role against each table, and two kos that never see each other.

## Order
Cleaner and caretaker first: small, and no new risk. Admin second, together with
the change history, because an admin handles money.
