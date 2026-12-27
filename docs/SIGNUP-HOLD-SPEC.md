# Sign-up is open, access opens one by one (migration 0072)

Owner's wish, 27 Dec 2026: anyone may sign up and set up, but then waits
until Kozin lets them in. Nobody is asked to pay while waiting.

1. `/daftar` → `/mulai` (name, property name, Pro trial or Free) → the setup
   guide → invite staff. All of that works while waiting.
2. Every other page says "Anda di daftar tunggu". Tenants can't be added: the
   database refuses too, so no tenant's papers come in before we are ready.
   The invited staff member can join and sees the same page.
3. Kozin's own owner sees the queue under Akun saya → Antrean pendaftar, with
   one button per property: "Izinkan masuk". A switch there stops the waiting
   for new sign-ups. An email to that owner says who is new.
4. Letting someone in starts the 14 days of the Pro trial then, not at sign-up,
   and sends them an email.
5. Paying: Free or Pro trial is chosen at sign-up, without paying. The plan
   and payment page opens after being let in; reminders come 7 days and 1 day
   before the trial ends. Juragan can't be picked until it is built.

Database: `subscriptions.let_in_at` (null = waiting; everyone from before is
in), `private.signup_hold`, `signup_queue()`, `let_in()`, `set_signup_hold()`.

# Kontrakan drawn as a street

A kontrakan's map is a street of houses instead of one building: one row to
start with, more rows when needed ("Blok A", "Blok B"; stored as rooms.floor).
Each house is the same coloured box as a room, with its own roof, along a
road. Used in the setup guide (add, rename, delete houses), on the Dashboard
and in Rumah & Penghuni; Fasilitas asks to pick a house. New houses are named
A1, A2, B1. Prices: one for all, and a field per house for a different one.
