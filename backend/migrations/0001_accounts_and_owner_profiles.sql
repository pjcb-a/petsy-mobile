-- Run in the Supabase SQL editor or through a controlled migration workflow.
-- Auth identities remain in auth.users; this schema stores app-owned records.
create table if not exists public.petsy_accounts (
  id uuid primary key references auth.users(id) on delete cascade,
  active_role text check (active_role in ('owner', 'sitter', 'pet-business')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.petsy_owner_profiles (
  account_id uuid primary key references public.petsy_accounts(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  email text not null,
  address text not null check (char_length(btrim(address)) between 5 and 200),
  updated_at timestamptz not null default now()
);

create table if not exists public.petsy_pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.petsy_owner_profiles(account_id) on delete cascade,
  position integer not null check (position between 0 and 19),
  profile jsonb not null check (jsonb_typeof(profile) = 'object'),
  unique (owner_id, position)
);

create index if not exists petsy_pets_owner_id_idx on public.petsy_pets(owner_id);

-- These tables are accessed only by the trusted Express API through DATABASE_URL.
-- Keep the Data API closed for them, including when project defaults grant access.
revoke all on public.petsy_accounts, public.petsy_owner_profiles, public.petsy_pets
  from public, anon, authenticated;
alter table public.petsy_accounts enable row level security;
alter table public.petsy_owner_profiles enable row level security;
alter table public.petsy_pets enable row level security;
