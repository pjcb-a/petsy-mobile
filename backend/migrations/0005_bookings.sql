-- Apply after 0004_sitter_availability.sql.
-- Booking details contain private owner contact and pet notes. Only Express reads them.
create table if not exists public.petsy_bookings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.petsy_accounts(id) on delete cascade,
  sitter_id uuid not null references public.petsy_sitter_profiles(account_id) on delete cascade,
  status text not null check (status in ('pending', 'accepted', 'declined', 'cancelled', 'completed')),
  details jsonb not null check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  rating_score integer check (rating_score between 1 and 5),
  rating_comment text check (rating_comment is null or char_length(rating_comment) <= 500),
  rated_at timestamptz,
  check ((rating_score is null and rating_comment is null and rated_at is null) or
         (status = 'completed' and rating_score is not null and rating_comment is not null and rated_at is not null))
);

create index if not exists petsy_bookings_owner_created_idx
  on public.petsy_bookings(owner_id, created_at desc);
create index if not exists petsy_bookings_sitter_created_idx
  on public.petsy_bookings(sitter_id, created_at desc);

-- One accepted or completed booking occupies a care day, including an overnight spillover day.
-- The primary key is the final concurrent-acceptance guard.
create table if not exists public.petsy_booking_occupancy (
  sitter_id uuid not null references public.petsy_sitter_profiles(account_id) on delete cascade,
  care_date date not null,
  booking_id uuid not null references public.petsy_bookings(id) on delete cascade,
  primary key (sitter_id, care_date)
);
create index if not exists petsy_booking_occupancy_booking_idx
  on public.petsy_booking_occupancy(booking_id);

revoke all on public.petsy_bookings, public.petsy_booking_occupancy
  from public, anon, authenticated;
alter table public.petsy_bookings enable row level security;
alter table public.petsy_booking_occupancy enable row level security;
