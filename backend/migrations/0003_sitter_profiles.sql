-- Apply after 0002_businesses_and_reviews.sql.
-- A listing contains the sitter's public profile, services, and base schedule.
-- Per-date overrides and bookings are still device-local in this phase.
create table if not exists public.petsy_sitter_profiles (
  account_id uuid primary key references public.petsy_accounts(id) on delete cascade,
  profile jsonb not null check (jsonb_typeof(profile) = 'object'),
  updated_at timestamptz not null default now()
);

create index if not exists petsy_sitter_profiles_updated_idx
  on public.petsy_sitter_profiles(updated_at desc, account_id);

revoke all on public.petsy_sitter_profiles from public, anon, authenticated;
alter table public.petsy_sitter_profiles enable row level security;
