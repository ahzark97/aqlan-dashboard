# Features introduce themselves

Owner's rule (29 Dec 2026): a feature shows itself with a tooltip at the right moment, so nobody has to explore the menus.

- `src/lib/tips.ts`: the list. Each tip has a trigger (`when`), the menu it lives in, two short lines and one button. The first that fits wins.
- `tip_facts()` (0092): everything the triggers look at, in one trip. Owners only.
- `src/app/(app)/feature-tip.tsx`: the bubble, pointing at the menu item (sidebar) or the bottom bar. It asks 3 seconds after a page has opened, so no page waits for it.
- One tip a day at most, never again once closed, never when the feature is already used. `wakeTips()` skips the wait when something just happened that a tip answers: sending a staff invite brings up "Impor data".

**Every new feature gets a tip**: add a fact to `tip_facts()` if needed, a rule to `TIPS`, and a line in `tests/tips.test.mjs`.

30 Dec 2026: a 14th came with giving a task to one person, a 15th with rooms by the day (0095): at least one tenant and three units without one, a 16th with who does what (0096): staff, a first task, and nothing set yet. A 17th for installing on a phone: two tenants, in a phone's browser, not installed (the browser says so with `?phone`).

Owner, 29 Dec 2026: 13 tips is the cap for what exists; from now on a tip is only added together with a new feature. The facts for tasks, late fees and contracts came with 0093; without it those three stay quiet.

30 Dec 2026: the end-of-trial popup (`src/app/(app)/trial-offer.tsx`) is not a tip, but is remembered in the same list (`trial-offer`) and keeps tips quiet that day. Last 3 days, once, only when payments are real (not in Midtrans test mode).
