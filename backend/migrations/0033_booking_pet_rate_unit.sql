alter table public.petsy_booking_schedule_entries
  drop constraint if exists petsy_booking_schedule_entries_rate_unit_check;

alter table public.petsy_booking_schedule_entries
  add constraint petsy_booking_schedule_entries_rate_unit_check
  check (rate_unit in ('pet', 'visit', 'walk', 'night'));
