-- Apply after 0001_accounts_and_owner_profiles.sql.
-- Business and service images remain device-local until an upload policy exists.
create table if not exists public.petsy_businesses (
  account_id uuid primary key references public.petsy_accounts(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  description text not null check (char_length(btrim(description)) between 10 and 500),
  address text not null check (char_length(btrim(address)) between 5 and 200),
  services jsonb not null check (jsonb_typeof(services) = 'array'),
  updated_at timestamptz not null default now()
);

create table if not exists public.petsy_business_reviews (
  id uuid primary key default gen_random_uuid(),
  business_owner_id uuid not null references public.petsy_businesses(account_id) on delete cascade,
  reviewer_id uuid not null references public.petsy_owner_profiles(account_id) on delete cascade,
  reviewer_name text not null,
  score integer not null check (score between 1 and 5),
  comment text not null check (char_length(btrim(comment)) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (business_owner_id, reviewer_id),
  check (business_owner_id <> reviewer_id)
);

create index if not exists petsy_business_reviews_business_created_idx
  on public.petsy_business_reviews(business_owner_id, created_at desc);

revoke all on public.petsy_businesses, public.petsy_business_reviews
  from public, anon, authenticated;
alter table public.petsy_businesses enable row level security;
alter table public.petsy_business_reviews enable row level security;
