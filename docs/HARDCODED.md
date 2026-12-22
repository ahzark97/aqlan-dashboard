# Hard-coded rules to make customizable — 2026-12-23

Everything below is fixed in code or the database today. A kos owner can't
change it from the app. Ordered by how much it blocks other kos owners.

## 1. Blocks other owners entirely
- **One kos per database.** `property_settings` is a single row; rooms,
  tenants and money have no owner/kos column. Several owners, or one owner
  with several kos, can't each have their own setup. (Multi-owner work, on hold.)

## 2. Business rules
- **Rent is one price for Putri and one for Pasutri**, for the whole kos.
  Rooms can't have their own price (bigger room, window, own bathroom). The
  move-in form lets you type a different price per tenant, but it doesn't
  remember it per room.
- **Kos types** fixed to Putri, Pasutri, Campur. Couple documents fixed to
  KTP suami + buku nikah or KK; owners can only set required/optional.
- **Room codes** must be `floor-number` like 2-5; the building map takes the
  floor from the first digit (so at most 9 floors, no building names/wings).
- **Room "not for rent" reasons** fixed to family use and repair.
- **Expense categories** fixed: listrik, internet, PAM, gaji penjaga,
  komisi, layanan online, perawatan, lainnya.
- **Bill repeat** only monthly or yearly.
- **Payment methods** only cash and transfer (plus "from deposit"). No QRIS
  or e-wallet labels, no second bank account.
- **One bank account** for transfer details in WhatsApp messages.
- **Pay-ahead discounts** only for 3, 6 and 12 months.
- **Promo months** 1–12 at move-in.
- **Late fee** shapes: none, once, or per day with a cap.
- **Guest fee** only per night, one price.
- **Facility item list and photos** fixed (AC, kasur, lemari, dispenser,
  mesin cuci…); conditions fixed to available / needs repair / needs replacing.
- **AC service** has its own single technician and interval (the new services
  list covers everything else).

## 3. Limits
- Rent Rp100.000–50 juta; payment day 1–28; late fee Rp1.000–10 juta;
  grace 0–30 days; forced move-out flag 3–90 days; upload 5 MB.

## 4. Defaults that are your kos's numbers
- Rent 2,1 / 2,4 juta, DP 700rb, deposit 500rb, guest night 50rb,
  commission 500rb. They pre-fill until the owner changes them.

## 5. Text and timing
- WhatsApp wording for reminders, guest nights, services and warnings.
- Morning email at 07:00 WIB.
- Greeting times (pagi, siang, sore, malam).
- Only Indonesian and English, Jakarta time, rupiah.

## 6. Layout
- Dashboard shortcuts: fixed set and order.
- Report charts and sections: fixed.

## Suggested order
1. One kos per database (multi-owner).
2. Room-level prices and room codes / building layout.
3. Expense categories, payment methods and bank accounts.
4. Kos types and document list.
5. WhatsApp message templates.
6. Facility item list.
