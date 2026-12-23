-- 0055: three more WhatsApp messages the owner can reword: the payment
-- receipt, the AC technician request and the upkeep vendor request.
alter table public.message_templates drop constraint if exists message_templates_key_check;
alter table public.message_templates add constraint message_templates_key_check
  check (key in ('pengingat', 'tamu', 'layanan', 'peringatan', 'kwitansi', 'teknisi', 'vendor'));
