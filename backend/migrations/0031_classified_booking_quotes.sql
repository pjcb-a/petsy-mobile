-- Quote versions and owner decisions are append-only. Provider requested dates
-- remain on the parent booking until an approved quote is accepted.
begin;

create table if not exists public.petsy_booking_quotes (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.petsy_bookings(id) on delete restrict,
  provider_id uuid not null references public.petsy_accounts(id) on delete restrict,
  owner_id uuid not null references public.petsy_accounts(id) on delete restrict,
  version integer not null check (version > 0),
  catalog_version integer,
  schedule jsonb not null check (jsonb_typeof(schedule) = 'object'),
  line_items jsonb not null check (jsonb_typeof(line_items) = 'array'),
  total_centavos bigint not null check (total_centavos >= 0),
  explanation text not null default '',
  created_at timestamptz not null default now(),
  unique (booking_id, version),
  foreign key (provider_id, catalog_version)
    references public.petsy_provider_catalog_versions(provider_id, version)
);

create table if not exists public.petsy_booking_quote_responses (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.petsy_booking_quotes(id) on delete restrict,
  booking_id uuid not null references public.petsy_bookings(id) on delete restrict,
  actor_id uuid not null references public.petsy_accounts(id) on delete restrict,
  action text not null check (action in ('approved', 'declined', 'revision_requested', 'provider_confirmed')),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists petsy_booking_quotes_booking_version_idx
  on public.petsy_booking_quotes(booking_id, version desc);
create index if not exists petsy_booking_quote_responses_booking_idx
  on public.petsy_booking_quote_responses(booking_id, created_at desc);

create or replace function public.petsy_guard_booking_quote_history()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then raise exception 'Booking quote history is append-only'; end if;
  return new;
end;
$$;
revoke all on function public.petsy_guard_booking_quote_history() from public, anon, authenticated;
drop trigger if exists petsy_guard_booking_quotes on public.petsy_booking_quotes;
create trigger petsy_guard_booking_quotes before update or delete on public.petsy_booking_quotes
  for each row execute function public.petsy_guard_booking_quote_history();
drop trigger if exists petsy_guard_booking_quote_responses on public.petsy_booking_quote_responses;
create trigger petsy_guard_booking_quote_responses before update or delete on public.petsy_booking_quote_responses
  for each row execute function public.petsy_guard_booking_quote_history();

revoke all on public.petsy_booking_quotes, public.petsy_booking_quote_responses from public, anon, authenticated;
alter table public.petsy_booking_quotes enable row level security;
alter table public.petsy_booking_quote_responses enable row level security;
commit;
