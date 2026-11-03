-- Apply after 0003_sitter_profiles.sql. Dates are care days, not UTC instants.
create table if not exists public.petsy_sitter_availability (
  account_id uuid not null references public.petsy_sitter_profiles(account_id) on delete cascade,
  care_date date not null,
  closed boolean,
  time_range jsonb check (time_range is null or jsonb_typeof(time_range) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (account_id, care_date)
);

revoke all on public.petsy_sitter_availability from public, anon, authenticated;
alter table public.petsy_sitter_availability enable row level security;
