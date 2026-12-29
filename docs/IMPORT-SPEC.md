# Import: an owner's own data into Kozin

Goal: an owner with a list in Excel, Google Sheets or another app is running in minutes.

## How it works
1. `src/lib/import/read.ts` turns .xlsx, CSV or pasted cells into rows, on the owner's device (nothing is uploaded). No .xls (before 2007), no password-protected files.
2. `src/lib/import/tenants.ts` guesses the row of heads and each column from the words people use (Indonesian and English), reads dates, money and phone numbers as people write them, and checks every row. A wrong guess is corrected with a dropdown; a wrong cell in place.
3. The server checks the same rows again, `import_data()` (0090) puts in all of them or none, with every normal database rule.
4. `undo_import()` takes it back out for 7 days, unless a tenant has new payments, documents or notes.

Four lists, each a tab: Penghuni, Penghuni lama, Biaya, Fasilitas. `src/lib/import/kinds.ts` holds what each one knows (columns, check, how a row looks); `import_more()` (0092) puts the last three in. What a file can't bring is said on the page before a file is chosen.

- Penghuni lama: name, room and dates only. No bills, payments or deposits, because those would change reports of past months. Stays in one room can't overlap; the room must exist.
The pages Biaya operasional, Fasilitas and Penghuni lama each have an "Impor dari Excel" button (`import-link.tsx`).

- Biaya (Pro): all count as paid on their date and show in that month's report. The kind is recognised from the words; an unknown kind is made. Same date, amount and name as an existing cost: left out.
- Fasilitas (Pro): a room or a place ("Dapur"). The price is a note on the item, not a cost. Same item in the same room: left out.

Rules for Penghuni: only people who live there now; one tenant per room; unknown rooms are made (within the plan); rent already due counts as paid, except the latest bill of a row marked unpaid; no ID photos (added later per room) and no agent commission. 300 rows at a time. Every plan.

## Adding another kind of list
Add a kind to `kinds.ts`, a branch to `import_more()` that writes `import_id`, and one to `private.undo_more()`. The reader and the page stay as they are.

## Not in yet
Old payments of past tenants, vehicles, photos, direct links to other apps (not looked into yet; an Excel export from them can work).
