-- Additive provider state foundation; apply after 0016 only with the V2 rollout.
-- Missing state rows and legacy unresolved accounts are ineligible by design.
begin;
create table if not exists public.petsy_provider_statuses (
  account_id uuid primary key references public.petsy_accounts(id) on delete restrict,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'revoked')),
  partnership_status text not null default 'non_partner'
    check (partnership_status in ('non_partner', 'active_partner', 'former_partner')),
  operational_status text not null default 'inactive'
    check (operational_status in ('inactive', 'active', 'suspended')),
  onboarding_completed_at timestamptz,
  authorized_approval_at timestamptz,
  approved_application_id uuid references public.petsy_provider_applications(id)
    on delete restrict,
  updated_at timestamptz not null default now()
);

create table if not exists public.petsy_provider_status_audit (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.petsy_accounts(id) on delete restrict,
  admin_id uuid not null references public.petsy_accounts(id) on delete restrict,
  status_kind text not null check (status_kind in
    ('verification', 'partnership', 'operational')),
  previous_value text,
  next_value text not null,
  reason text,
  created_at timestamptz not null default now(),
  check (
    status_kind = 'verification' and next_value in
      ('unverified', 'pending', 'verified', 'revoked') or
    status_kind = 'partnership' and next_value in
      ('non_partner', 'active_partner', 'former_partner') or
    status_kind = 'operational' and next_value in
      ('inactive', 'active', 'suspended')
  )
);
create index if not exists petsy_provider_status_audit_account_idx
  on public.petsy_provider_status_audit(account_id, created_at desc);

-- The review trigger from 0016 supplies the same append-only Admin guard.
create trigger petsy_guard_provider_status_audit
  before insert or update or delete on public.petsy_provider_status_audit
  for each row execute function public.petsy_guard_provider_application_review();

revoke all on public.petsy_provider_statuses,
  public.petsy_provider_status_audit from public, anon, authenticated;
alter table public.petsy_provider_statuses enable row level security;
alter table public.petsy_provider_status_audit enable row level security;
commit;
