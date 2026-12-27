# Digital contract (Pro)

The owner sends a private link on WhatsApp; the tenant reads, agrees and signs
on their phone without an account. Approved by the owner on 2026-12-27.

## Flow
1. Pengaturan → Dokumen: contract text and house rules, with fill-ins like
   `{kamar}`. A starting text is built in; the owner changes what they like.
2. Room page → "Kirim kontrak" (current or next tenant). The text is filled in
   and frozen with the owner's saved signature (Akun → Tanda tangan, required).
   WhatsApp opens with the link; the owner presses send.
3. The tenant opens `/kontrak?kode=…`, reads, ticks "setuju", types their name
   and signs. The link works for 14 days.
4. Both can open the PDF: the owner from the room page and Penghuni lama, the
   tenant from the same link for 30 days. The owner gets an email.

5. E-meterai (optional, 0067): the owner downloads the signed PDF, puts the
   stamp on it at an official Peruri service and uploads the result. Both then
   download that version; the plain one stays available to the owner. Kozin
   doesn't sell or check stamps. The owner sets it to not used, optional or
   required (Pengaturan → Dokumen); a contract keeps the rule it was sent under.

## Data (migration 0066)
- `property_settings.contract_body`, `house_rules`: null = built-in text.
- `contracts`: one row per contract sent, with a copy of the text, both
  signatures (PNG), names, times and a SHA-256 fingerprint of the text.

## Rules
- Only a hash of the link's code is stored. Sending again makes a new link and
  removes the unsigned one before it.
- A signed contract can't be changed or deleted in the app; it goes only when
  the tenant's record is deleted.
- Owners only (it names the rent); staff and other kos see nothing. A visitor
  without the code gets nothing.
- Stays available for reading after a plan ends; sending needs Pro.

## Not included
Certified e-signature (PSrE), buying e-meterai inside Kozin, a deposit receipt, ID checks at
signing. The wording and its legal weight need a lawyer.
