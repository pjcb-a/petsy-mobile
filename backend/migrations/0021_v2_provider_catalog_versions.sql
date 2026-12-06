-- Apply after 0020 with a coordinated API release. This migration creates no
-- production catalog, price, quote, or booking; legacy bookings remain intact.
begin;
create table if not exists public.petsy_provider_catalog_versions (
  provider_id uuid not null references public.petsy_accounts(id) on delete restrict,
  version integer not null check (version > 0),
  catalog jsonb not null check (
    jsonb_typeof(catalog) = 'object' and
    catalog->>'providerId' = provider_id::text and
    catalog->>'version' = version::text and
    catalog->>'source' = 'authorized'
  ),
  created_at timestamptz not null default now(),
  primary key (provider_id, version)
);

create or replace function public.petsy_guard_provider_catalog_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    raise exception 'Provider catalog versions are immutable';
  end if;
  if not exists (
    select 1 from public.petsy_accounts account
    where account.id = new.provider_id
      and account.active_role in ('pet_sitter', 'pet_business_owner')
      and not account.migration_resolution_required
  ) then
    raise exception 'A resolved provider account must own the catalog';
  end if;
  return new;
end;
$$;
revoke all on function public.petsy_guard_provider_catalog_version() from public, anon, authenticated;
drop trigger if exists petsy_guard_provider_catalog_version on public.petsy_provider_catalog_versions;
create trigger petsy_guard_provider_catalog_version
  before insert or update or delete on public.petsy_provider_catalog_versions
  for each row execute function public.petsy_guard_provider_catalog_version();

-- Express/privileged administration must validate catalog JSON against the
-- application schema before insert. Browser clients receive no table grants.
revoke all on public.petsy_provider_catalog_versions from public, anon, authenticated;
alter table public.petsy_provider_catalog_versions enable row level security;
commit;
