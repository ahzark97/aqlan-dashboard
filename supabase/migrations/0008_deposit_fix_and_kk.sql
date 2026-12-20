-- 1. Kartu Keluarga as a document type.
alter type public.doc_type add value if not exists 'kk';

-- 2. Correct a deposit, owner only, with a reason.
--    p_mode = 'unpaid': the deposit was recorded as paid by mistake (e.g. the
--                       "penghuni lama" opening balance). Its payments are
--                       voided, so the deposit shows as still owed.
--    p_mode = 'none':   there is no deposit for this stay. Payments are voided,
--                       the deposit bill is cancelled and the agreed deposit
--                       becomes 0 (so move-out has nothing to return).
--    After a room move the deposit bill sits on the first stay, so the whole
--    chain of stays (previous_tenancy_id) is searched.
create or replace function public.correct_deposit(p_tenancy_id uuid, p_mode text, p_reason text)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_status  public.tenancy_status;
  v_invoice uuid;
  v_reason  text := trim(coalesce(p_reason, ''));
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mengoreksi deposit.';
  end if;
  if p_mode not in ('unpaid', 'none') then
    raise exception 'Pilihan koreksi tidak dikenal.';
  end if;
  if length(v_reason) < 3 then
    raise exception 'Tulis alasan koreksi.';
  end if;

  select status into v_status from public.tenancies where id = p_tenancy_id;
  if v_status is null or v_status not in ('booked', 'active') then
    raise exception 'Deposit hanya bisa dikoreksi untuk penghuni yang masih tinggal atau memesan.';
  end if;

  with recursive chain as (
    select id, previous_tenancy_id from public.tenancies where id = p_tenancy_id
    union all
    select t.id, t.previous_tenancy_id from public.tenancies t join chain c on t.id = c.previous_tenancy_id
  )
  select i.id into v_invoice
  from public.invoices i join chain c on c.id = i.tenancy_id
  where i.kind = 'deposit' and i.status <> 'void'
  limit 1;
  if v_invoice is null then
    raise exception 'Tidak ada tagihan deposit untuk dikoreksi.';
  end if;

  update public.payments
     set voided_at = now(), voided_by = auth.uid(), void_reason = 'Koreksi deposit: ' || v_reason
   where invoice_id = v_invoice and voided_at is null;

  if p_mode = 'none' then
    update public.invoices
       set status = 'void', void_reason = 'Tidak ada deposit: ' || v_reason
     where id = v_invoice;
    with recursive chain as (
      select id, previous_tenancy_id from public.tenancies where id = p_tenancy_id
      union all
      select t.id, t.previous_tenancy_id from public.tenancies t join chain c on t.id = c.previous_tenancy_id
    )
    update public.tenancies t set deposit_amount = 0
      from chain c
     where t.id = c.id and t.deposit_returned_amount is null;
  end if;
end;
$$;
revoke execute on function public.correct_deposit(uuid, text, text) from public, anon;
grant  execute on function public.correct_deposit(uuid, text, text) to authenticated;
