-- 0046: no pre-filled Aqlan prices for a new kos (docs/CUSTOMIZE-SPEC.md §6).
-- Rent, DP, deposit, guest night and commission start empty (NULL = not set)
-- instead of Aqlan's numbers. Stored values are not touched.

alter table public.property_settings
  alter column rate_single             drop default,
  alter column rate_single             drop not null,
  alter column rate_couple             drop default,
  alter column rate_couple             drop not null,
  alter column booking_dp_amount       drop default,
  alter column booking_dp_amount       drop not null,
  alter column security_deposit_amount drop default,
  alter column security_deposit_amount drop not null,
  alter column guest_fee_per_night     drop default,
  alter column guest_fee_per_night     drop not null,
  alter column agent_commission_amount drop default,
  alter column agent_commission_amount drop not null;

-- A tenancy's deposit is always sent by the move-in form; 0 means none.
alter table public.tenancies alter column deposit_amount set default 0;

-- Guest nights: no fallback price; ask the owner to set one.
create or replace function public.record_guest_stay(p_tenancy_id uuid, p_start_date date, p_nights integer, p_note text default null)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_tenancy public.tenancies;
  v_rate bigint;
  v_last date;
  v_invoice uuid;
  v_desc text;
  v_months text[] := array['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;
  if p_nights is null or p_nights < 1 or p_nights > 31 then
    raise exception 'Jumlah malam harus 1 sampai 31.';
  end if;
  if p_start_date is null then
    raise exception 'Isi tanggal mulai menginap.';
  end if;

  select * into v_tenancy from public.tenancies where id = p_tenancy_id;
  if not found or v_tenancy.status <> 'active' then
    raise exception 'Tamu hanya bisa dicatat untuk penghuni yang sedang tinggal.';
  end if;
  if p_start_date < v_tenancy.start_date then
    raise exception 'Tanggal menginap sebelum penghuni masuk.';
  end if;

  select guest_fee_per_night into v_rate from public.property_settings limit 1;
  if v_rate is null or v_rate <= 0 then
    raise exception 'Biaya tamu per malam belum diisi. Isi dulu di Pengaturan.';
  end if;
  v_last := p_start_date + (p_nights - 1);

  v_desc := 'Tamu menginap ' || p_nights || ' malam, '
    || extract(day from p_start_date)::int || ' ' || v_months[extract(month from p_start_date)::int]
    || case when p_nights > 1
         then ' – ' || extract(day from v_last)::int || ' ' || v_months[extract(month from v_last)::int]
         else '' end
    || ' ' || extract(year from v_last)::int
    || case when nullif(btrim(p_note), '') is not null then ' (' || left(btrim(p_note), 60) || ')' else '' end;

  insert into public.invoices (tenancy_id, kind, description, amount, due_date)
  values (p_tenancy_id, 'guest_fee', v_desc, v_rate * p_nights, p_start_date)
  returning id into v_invoice;

  insert into public.guest_stays (tenancy_id, start_date, nights, rate, note, invoice_id)
  values (p_tenancy_id, p_start_date, p_nights, v_rate, nullif(btrim(p_note), ''), v_invoice);

  return v_invoice;
end;
$function$;
