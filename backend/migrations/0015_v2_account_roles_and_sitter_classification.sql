-- V2 role foundation. Apply after 0014 only together with the V2 account API.
-- Do not deploy while PUT /v1/me/role still permits self-service updates.
-- Preserve every legacy profile and relationship; hold ambiguous accounts.
begin;

alter table public.petsy_accounts
  add column if not exists legacy_active_role text;
alter table public.petsy_accounts
  add column if not exists migration_resolution_required boolean not null default false;

-- Remove the legacy value constraint before mapping rows to canonical roles.
alter table public.petsy_accounts
  drop constraint if exists petsy_accounts_active_role_check;

update public.petsy_accounts a set legacy_active_role = a.active_role
where legacy_active_role is null and a.active_role in ('owner', 'sitter', 'pet-business');

with profile_counts as (
  select a.id,
    (case when o.account_id is null then 0 else 1 end +
     case when s.account_id is null then 0 else 1 end +
     case when b.account_id is null then 0 else 1 end) as profile_count,
    (o.account_id is not null and a.active_role <> 'owner' or
     s.account_id is not null and a.active_role <> 'sitter' or
     b.account_id is not null and a.active_role <> 'pet-business') as mismatch
  from public.petsy_accounts a
  left join public.petsy_owner_profiles o on o.account_id = a.id
  left join public.petsy_sitter_profiles s on s.account_id = a.id
  left join public.petsy_businesses b on b.account_id = a.id
)
update public.petsy_accounts a set
  migration_resolution_required = p.profile_count > 1 or p.mismatch or
    a.active_role is null or a.active_role not in ('owner', 'sitter', 'pet-business'),
  active_role = case when p.profile_count > 1 or p.mismatch then null
    when a.active_role = 'owner' then 'pet_owner'
    when a.active_role = 'sitter' then 'pet_sitter'
    when a.active_role = 'pet-business' then 'pet_business_owner'
    else null end
from profile_counts p where p.id = a.id
  and (a.active_role is null or a.active_role not in
    ('pet_owner', 'pet_sitter', 'pet_business_owner', 'admin'));

alter table public.petsy_accounts
  add constraint petsy_accounts_active_role_check
  check (active_role in ('pet_owner', 'pet_sitter', 'pet_business_owner', 'admin'));
do $$
begin
  if not exists (select 1 from pg_constraint
    where conrelid = 'public.petsy_accounts'::regclass
      and conname = 'petsy_accounts_role_resolution_check') then
    alter table public.petsy_accounts
      add constraint petsy_accounts_role_resolution_check
      check ((migration_resolution_required and active_role is null) or
        (not migration_resolution_required and active_role is not null));
  end if;
end $$;

-- Existing sitter profiles remain unclassified until their classification is
-- reviewed. No individual/organization value is inferred from profile text.
alter table public.petsy_sitter_profiles
  add column if not exists provider_classification text;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.petsy_sitter_profiles'::regclass
      and conname = 'petsy_sitter_profiles_provider_classification_check'
  ) then
    alter table public.petsy_sitter_profiles
      add constraint petsy_sitter_profiles_provider_classification_check
      check (provider_classification in ('independent', 'organization'));
  end if;
end $$;
commit;
