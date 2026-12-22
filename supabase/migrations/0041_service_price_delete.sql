-- Services: building upkeep gets a usual price instead of a repeat schedule,
-- services can be deleted, and a recorded job can be undone.

-- Upkeep may now carry a usual price (pre-fills the cost); still no unit.
alter table public.services drop constraint services_upkeep_unpriced;
alter table public.services add constraint services_upkeep_no_unit check (kind = 'tenant' or unit_label is null);
update public.services set repeat_months = null where kind = 'upkeep';

-- Deleting a service removes its job list. The bills and expenses those jobs
-- made stay, so money totals never change by deleting a service.
alter table public.service_jobs drop constraint service_jobs_service_id_fkey;
alter table public.service_jobs add constraint service_jobs_service_id_fkey
  foreign key (service_id) references public.services (id) on delete cascade;

-- Owner: undo a recorded job. Upkeep: its expense is removed too. Tenant
-- service: its bill is cancelled (void), unless the tenant already paid.
create or replace function public.delete_service_job(p_job_id uuid) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_job public.service_jobs;
  v_status public.invoice_status;
begin
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;
  select * into v_job from public.service_jobs where id = p_job_id for update;
  if not found then
    raise exception 'Catatan tidak ditemukan. Muat ulang halaman.';
  end if;
  if v_job.invoice_id is not null then
    select status into v_status from public.invoices where id = v_job.invoice_id for update;
    if v_status in ('paid', 'partial') then
      raise exception 'Tagihan layanan ini sudah dibayar. Batalkan pembayarannya dulu.';
    end if;
  end if;
  delete from public.service_jobs where id = p_job_id;
  if v_job.invoice_id is not null then
    update public.invoices set status = 'void', void_reason = 'Catatan layanan dihapus' where id = v_job.invoice_id;
  end if;
  if v_job.expense_id is not null then
    delete from public.expenses where id = v_job.expense_id;
  end if;
end;
$$;
revoke execute on function public.delete_service_job(uuid) from public, anon;
grant execute on function public.delete_service_job(uuid) to authenticated;
