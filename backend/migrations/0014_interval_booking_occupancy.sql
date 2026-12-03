-- Apply after 0013_sitter_scheduling_foundation.sql. Accepted appointments
-- may share a care date when their times do not conflict. Express serializes
-- acceptance on the sitter profile row and checks appointment intervals.
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.petsy_booking_occupancy'::regclass
      and contype = 'p' and array_length(conkey, 1) = 2
  ) then
    alter table public.petsy_booking_occupancy
      drop constraint petsy_booking_occupancy_pkey;
    alter table public.petsy_booking_occupancy
      add constraint petsy_booking_occupancy_pkey
      primary key (sitter_id, care_date, booking_id);
  end if;
end $$;
