# Import: an owner's own data into Kozin

Goal: an owner with a list in Excel, Google Sheets or another app is running in minutes.

## How it works
1. `src/lib/import/read.ts` turns .xlsx, CSV or pasted cells into rows, on the owner's device (nothing is uploaded). No .xls (before 2007), no password-protected files.
2. `src/lib/import/tenants.ts` guesses the row of heads and each column from the words people use (Indonesian and English), reads dates, money and phone numbers as people write them, and checks every row. A wrong guess is corrected with a dropdown; a wrong cell in place.
3. The server checks the same rows again, `import_data()` (0090) puts in all of them or none, with every normal database rule.
4. `undo_import()` takes it back out for 7 days, unless a tenant has new payments, documents or notes.

Rules: only people who live there now; one tenant per room; unknown rooms are made (within the plan); rent already due counts as paid, except the latest bill of a row marked unpaid; no ID photos (added later per room) and no agent commission. 300 rows at a time. Every plan.

## Adding another kind of list
Costs, past tenants or facilities follow the same four steps: fields and heads like `tenants.ts`, a check, an `import_…()` function that writes `import_id`, and its part in `undo_import()`. The reader stays as it is.

## Not in yet
Past tenants and their payments, operating costs, vehicles, photos, direct links to other apps (not looked into yet; an Excel export from them can work).
