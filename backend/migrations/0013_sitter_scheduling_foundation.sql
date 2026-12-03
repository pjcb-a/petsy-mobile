-- Apply after 0012_provider_profile_images.sql.
-- Existing single ranges and occupied care days remain authoritative until the
-- corresponding availability and booking endpoints adopt the new representation.
create or replace function public.petsy_valid_time_windows(windows jsonb)
returns boolean language plpgsql immutable set search_path = pg_catalog as $$
declare
  window_value jsonb;
  start_clock text;
  end_clock text;
  start_minute integer;
  end_minute integer;
  previous_end integer := -1;
  crosses_midnight boolean;
begin
  if windows is null then return true; end if;
  if jsonb_typeof(windows) <> 'array' then return false; end if;
  if jsonb_array_length(windows) > 48 then return false; end if;

  for window_value in select value from jsonb_array_elements(windows) loop
    if jsonb_typeof(window_value) <> 'object' or
       jsonb_typeof(window_value->'overnight') is distinct from 'boolean' then return false; end if;
    start_clock := window_value->>'start';
    end_clock := window_value->>'end';
    if start_clock is null or end_clock is null or
       start_clock !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or
       end_clock !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then return false; end if;

    start_minute := substring(start_clock from 1 for 2)::integer * 60 + substring(start_clock from 4 for 2)::integer;
    end_minute := substring(end_clock from 1 for 2)::integer * 60 + substring(end_clock from 4 for 2)::integer;
    crosses_midnight := window_value->'overnight' = 'true'::jsonb;
    if crosses_midnight then
      if end_minute > start_minute then return false; end if;
      end_minute := end_minute + 1440;
    elsif end_minute <= start_minute then
      return false;
    end if;
    if start_minute < previous_end then return false; end if;
    previous_end := end_minute;
  end loop;
  return true;
end $$;

create or replace function public.petsy_valid_window_map(windows_by_day jsonb, weekly boolean)
returns boolean language plpgsql immutable set search_path = pg_catalog as $$
declare
  day_key text;
  day_windows jsonb;
begin
  if windows_by_day is null then return true; end if;
  if jsonb_typeof(windows_by_day) <> 'object' then return false; end if;
  for day_key, day_windows in select key, value from jsonb_each(windows_by_day) loop
    if weekly then
      if day_key !~ '^[0-6]$' then return false; end if;
    else
      if day_key !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return false; end if;
      begin
        perform make_date(substring(day_key from 1 for 4)::integer,
                          substring(day_key from 6 for 2)::integer,
                          substring(day_key from 9 for 2)::integer);
      exception when datetime_field_overflow then
        return false;
      end;
    end if;
    if not public.petsy_valid_time_windows(day_windows) then return false; end if;
  end loop;
  return true;
end $$;

-- New recurring windows live beside legacy weeklyRanges/dateRanges in the
-- existing profile JSON. No existing profile needs to be rewritten.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'petsy_sitter_profile_windows_check'
                 and conrelid = 'public.petsy_sitter_profiles'::regclass) then
    alter table public.petsy_sitter_profiles add constraint petsy_sitter_profile_windows_check
      check (public.petsy_valid_window_map(profile->'schedule'->'weeklyWindows', true) and
             public.petsy_valid_window_map(profile->'schedule'->'dateWindows', false));
  end if;
end $$;

alter table public.petsy_sitter_availability
  add column if not exists override_type text,
  add column if not exists time_ranges jsonb;

-- A null override_type denotes an untouched legacy row. A future reset to the
-- recurring schedule clears both new fields and the legacy override values.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'petsy_sitter_override_windows_check'
                 and conrelid = 'public.petsy_sitter_availability'::regclass) then
    alter table public.petsy_sitter_availability add constraint petsy_sitter_override_windows_check
      check (
        (override_type is null and time_ranges is null) or
        (override_type = 'closed' and closed is true and time_ranges is null) or
        (override_type = 'custom' and closed is false and time_range is null and
         time_ranges is not null and time_ranges <> '[]'::jsonb and
         public.petsy_valid_time_windows(time_ranges))
      );
  end if;
end $$;

-- Service scheduling fields will be stored with each existing listing service
-- in profile JSON; its name remains the service identifier and its current
-- price/unit remain unchanged until the service configuration phase. The
-- optional scheduling object holds durationMinutes, maxConcurrentAppointments,
-- minNoticeMinutes, and bufferMinutes; no defaults are applied in this phase.
-- Schedule entries are added only for future bookings. Historical booking
-- details and the existing occupied-day guard are not rewritten or inferred.
create table if not exists public.petsy_booking_schedule_entries (
  booking_id uuid not null references public.petsy_bookings(id) on delete cascade,
  care_date date not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  service_name text not null check (char_length(service_name) between 1 and 80),
  duration_minutes integer not null check (duration_minutes > 0),
  rate_amount integer not null check (rate_amount between 1 and 100000),
  rate_unit text not null check (rate_unit in ('visit', 'walk', 'night')),
  primary key (booking_id, care_date),
  check (ends_at > starts_at),
  check ((starts_at at time zone 'Asia/Manila')::date = care_date),
  check (extract(epoch from (ends_at - starts_at)) = duration_minutes * 60)
);

revoke all on public.petsy_booking_schedule_entries from public, anon, authenticated;
alter table public.petsy_booking_schedule_entries enable row level security;
