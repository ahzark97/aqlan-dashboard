import type { StaffRole } from "@/lib/auth";

// What each kind of staff may do, in the owner's words. The rules themselves
// are in the database (0086, 0087, docs/ROLES-SPEC.md).
export const STAFF_ROLES: { id: StaffRole; name: [string, string]; can: [string, string]; not: [string, string] }[] = [
  { id: "cleaner", name: ["Cleaner", "Cleaner"], can: ["Tugas, foto kamar, dan cek barang.", "Tasks, room photos and checking items."], not: ["Tidak melihat nama penghuni dan uang.", "Doesn't see tenants' names or money."] },
  { id: "caretaker", name: ["Caretaker", "Caretaker"], can: ["Seperti cleaner, plus kontak penghuni, check-in, dan tamu.", "Like a cleaner, plus tenants' contacts, check-in and guests."], not: ["Tidak melihat uang, kecuali Anda izinkan.", "Doesn't see money, unless you allow it."] },
  { id: "admin", name: ["Admin", "Admin"], can: ["Penghuni baru, tagihan, catat bayar, biaya, dan pesan.", "New tenants, bills, recording payments, costs and messages."], not: ["Tidak bisa mengubah harga, rekening, diskon, deposit, atau staf.", "Can't change prices, the bank account, discounts, deposits or staff."] },
];
export const roleName = (r: StaffRole | null | undefined): [string, string] => STAFF_ROLES.find((x) => x.id === r)?.name ?? ["Staf", "Staff"];
