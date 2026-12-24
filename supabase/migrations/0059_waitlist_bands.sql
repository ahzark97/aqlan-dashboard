-- 0059: the waitlist form now asks for 1-10, 11-30, 30+ or several kos, the
-- same steps as the plans. The old answers stay valid, so rows already saved
-- and the version now live keep working.
alter table public.waitlist_survey drop constraint waitlist_survey_room_band_check;
alter table public.waitlist_survey add constraint waitlist_survey_room_band_check
  check (room_band in ('1-10', '11-30', '30+', 'multi', '1-3', '4-15', '16-30'));
