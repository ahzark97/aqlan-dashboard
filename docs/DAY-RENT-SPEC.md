# Sewa harian untuk umum (0095)

An empty room for a guest who isn't a tenant and doesn't belong to one. Pro and
Juragan, kos only (a kontrakan is let by the month or year). Off until the
owner switches it on, after a popup: daily guests can count as lodging, with
its own permits and local tax, and the rules differ by area.

## How it works
1. Pengaturan → Harga & tagihan, inside the rent card: a switch, and a price per
   day for one and for two people. Saved with the page's save bar.
2. On an empty room's page, owner or admin records the guest: name, WhatsApp,
   how many, from when, how many days (1–31), how they paid, and a KTP photo if
   wanted. It is saved as paid: no money, no booking.
3. The room shows who has it and until when; the map and the calendar too.

## Rules (all in the database)
- Monthly tenants come first: not in a room someone lives in, and it must end
  before the next booking starts. While a guest has the room, nobody can move
  in, book those days, or put a tenant's relative there.
- Two guests never overlap.
- Cancelling: either the money went back (it leaves the reports) or the owner
  keeps it (it stays). The days are free again either way.
- A caretaker sees who is in the room and when, amounts only if the owner lets
  them see the money. A cleaner sees nothing about the guest.
- The income is its own line in Laporan, "Sewa harian", counted on the day paid. It is also in Tagihan → Riwayat and,
  since 0097, in the evening email under its own heading.
- The KTP photo sits with the other ID photos, for the owner only, and is
  deleted three months after the last day, when the owner opens the Dashboard.
- A PDF receipt (30 Dec 2026), for owner and admin: on the room's page while the
  guest is there, and in Tagihan → Riwayat afterwards. None when the money went
  back; when it was kept, the receipt says so.

## Not in this version
Prices per season or per room, a deposit, paying later, online booking, day
guests under "check-in besok" in the evening email, and the nightly job for the KTP photo (`doc-purge` only knows
tenants).
