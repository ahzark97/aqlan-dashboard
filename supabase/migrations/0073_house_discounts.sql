-- 0073: discounts and paying ahead for a kontrakan. There one bill can be a
-- year, so "2 bills ahead" is 2 years: rules are matched on the real number of
-- months, "Rp per month" counts every month in the bill, and the names on
-- receipts say so. A kos (one month per bill) keeps the same sums and texts.
-- Needs 0071.

alter table public.prepay_rules drop constraint prepay_rules_months_check;
alter table public.prepay_rules add constraint prepay_rules_months_check check (months between 2 and 60);

create function public.ahead_text(p_bills integer, p_rent_months integer)
returns text language sql immutable set search_path = '' as $$
  select case when p_rent_months % 12 = 0 then (p_bills * p_rent_months / 12) || ' tahun' else (p_bills * p_rent_months) || ' bulan' end;
$$;
revoke all on function public.ahead_text(integer, integer) from public, anon;
grant execute on function public.ahead_text(integer, integer) to authenticated;

-- Small edits, as in 0071. Stops if a function isn't the version expected.
create function private.swap_text(p_name text, p_old text, p_new text)
returns void language plpgsql set search_path = '' as $$
declare v_def text;
begin
  select replace(pg_get_functiondef(p.oid), E'\r', '') into strict v_def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = p_name;
  if (length(v_def) - length(replace(v_def, p_old, ''))) / length(p_old) <> 1 then
    raise exception '% is not the expected version', p_name;
  end if;
  execute replace(v_def, p_old, p_new);
end;
$$;
select private.swap_text('prepay_prepare', 'if exists (select 1 from public.invoices i', 'if p_months * v_t.rent_months > 60 then
    raise exception ''Bayar di muka paling lama 5 tahun.'';
  end if;
  if exists (select 1 from public.invoices i');
select private.swap_text('prepay_prepare', 'where months = p_months;', 'where months = p_months * v_t.rent_months;');
select private.swap_text('prepay_prepare', '''Bayar '' || p_months || '' bulan di muka'', v_rule.kind, v_rule.value,',
  '''Bayar '' || public.ahead_text(p_months, v_t.rent_months) || '' di muka'', v_rule.kind, case v_rule.kind when ''amount'' then v_rule.value * v_t.rent_months else v_rule.value end,');
select private.swap_text('record_prepayment', '''Bayar '' || p_months || '' bulan di muka''',
  '''Bayar '' || public.ahead_text(p_months, (select t.rent_months from public.tenancies t where t.id = p_tenancy_id)) || '' di muka''');
drop function private.swap_text(text, text, text);
