-- Apply after 0023 with the matching backend. Estimates are append-only;
-- they are not accepted booking charges or payment records.
begin;
create table if not exists public.petsy_provider_price_estimates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.petsy_accounts(id) on delete restrict,
  provider_id uuid not null references public.petsy_accounts(id) on delete restrict,
  service_id uuid not null,
  catalog_version integer not null,
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot->>'providerId' = provider_id::text
    and snapshot->>'serviceId' = service_id::text
    and snapshot->>'catalogVersion' = catalog_version::text
    and snapshot->>'currency' = 'PHP'
    and jsonb_typeof(snapshot->'totalCentavos') = 'number'
  ),
  created_at timestamptz not null default now(),
  foreign key (provider_id, catalog_version)
    references public.petsy_provider_catalog_versions(provider_id, version) on delete restrict
);
create index if not exists petsy_provider_price_estimates_owner_idx
  on public.petsy_provider_price_estimates(owner_id, created_at desc);

create or replace function public.petsy_guard_price_estimate_snapshot()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    raise exception 'Price estimate snapshots are immutable';
  end if;
  if not exists (select 1 from public.petsy_accounts account
    where account.id = new.owner_id and account.active_role = 'pet_owner'
      and not account.migration_resolution_required)
    or not exists (select 1 from public.petsy_accounts account
      where account.id = new.provider_id and account.active_role = 'pet_sitter'
        and not account.migration_resolution_required
        and public.petsy_provider_public_eligible(account.id)) then
    raise exception 'Estimate account roles or provider eligibility are invalid';
  end if;
  return new;
end;
$$;
revoke all on function public.petsy_guard_price_estimate_snapshot() from public, anon, authenticated;
drop trigger if exists petsy_guard_price_estimate_snapshot on public.petsy_provider_price_estimates;
create trigger petsy_guard_price_estimate_snapshot
  before insert or update or delete on public.petsy_provider_price_estimates
  for each row execute function public.petsy_guard_price_estimate_snapshot();
revoke all on public.petsy_provider_price_estimates from public, anon, authenticated;
alter table public.petsy_provider_price_estimates enable row level security;
commit;
