-- Monotonic revisions let clients check for booking changes without fetching
-- private booking details on every foreground poll.
create sequence if not exists public.petsy_booking_revision_seq as bigint;

alter table public.petsy_bookings
  add column if not exists revision bigint;

update public.petsy_bookings
set revision = nextval('public.petsy_booking_revision_seq')
where revision is null;

alter table public.petsy_bookings
  alter column revision set default nextval('public.petsy_booking_revision_seq'),
  alter column revision set not null;

revoke all on sequence public.petsy_booking_revision_seq
  from public, anon, authenticated;
