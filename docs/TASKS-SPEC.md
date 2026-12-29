# Tugas and tenant reports (migration 0070)

One page for everything that has to be done in the building, for owner and
staff. Pro and Juragan.

## What is on /tugas
1. Automatic: rooms to get ready, repairs, AC services, rooms never checked,
   people moving in or out this week. Worked out from other data, never saved.
2. From the owner or staff: a title, optional room, due date, note, and repeat
   (week, month, 3, 6 or 12 months). Finishing a repeating task makes the next.
3. From tenants: a report sent from the room's QR code.

Three views: now (late, today, no date, new reports), later, done (30 days).
Staff start and finish tasks, with an optional note and photo. No money here.

## Tenant reports
- Off until the owner switches them on (`reports_on`). Off = every QR and link
  stops working at once; saved reports stay.
- Each room has its own secret link, shown as a QR to print. No account. A new
  link can be made; the old one then stops.
- The tenant picks a kind, writes a line, may add one photo, and sees their
  reports: received, in progress, done. Only reports since the current tenant
  moved in, without names.
- At most 5 open reports and 10 a day per room.
- Photos are kept in the database, shrunk, and removed 90 days after the task
  is done.

## For one person (0094)
Owner and admin choose who a task is for when adding it, or later in the list;
tenant reports too. Empty = everyone. Shown once there are two people.
- Staff see their own and everyone's tasks; a colleague's are under "Untuk
  orang lain". Anyone on the team may still finish it: `done_by` says who did.
- The next one of a repeating task stays with the same person.
- Someone whose access is stopped hands open tasks back to everyone.
- `team_names()` gives staff their colleagues' names, nothing else.

## Kinds of work (0096)
Cleaning, finance, security & household, repairs, or none. Guessed from the
title (`src/lib/task-jobs.ts`), shown in the form and free to change. Only
shown once there are two people.
- Pengaturan → Staf & servis → Siapa mengerjakan apa: the owner picks a person
  per kind, or everyone. Nothing is shared out before it is saved; the fields
  start with the only person who has the fitting role.
- The person follows the kind while adding a task. Staff don't choose: theirs
  goes to whoever does that work. A tenant's report is always repairs.
- What Kozin finds itself follows it too: rooms to check and photograph are
  cleaning, broken items and AC services repairs.
- A finance task is seen by owner, admins, the person it is for and who wrote
  it. By itself it only goes to an owner or admin.
- Tasks from before stay as they are, without a kind.
- Stopping someone's access puts their kinds of work back to everyone.

## Not in this version
A question at move-out, messages to the tenant when the status changes, and a
message to the person who gets a task.
