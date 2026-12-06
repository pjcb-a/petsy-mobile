-- Provider application records only. Apply after 0015 when the V2 rollout is approved.
-- No existing account, profile, booking, or review row is changed.
begin;
create table if not exists public.petsy_provider_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.petsy_accounts(id) on delete restrict,
  intended_role text not null check (intended_role in ('pet_sitter', 'pet_business_owner')),
  submitted_information jsonb not null default '{}'::jsonb
    check (jsonb_typeof(submitted_information) = 'object'),
  application_status text not null default 'draft'
    check (application_status in ('draft', 'submitted', 'under_review',
      'changes_requested', 'approved', 'rejected')),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (application_status = 'draft' or submitted_at is not null)
);
create index if not exists petsy_provider_applications_applicant_idx
  on public.petsy_provider_applications(applicant_id, created_at desc);

-- Applications belong to an existing, resolved account of the intended role.
-- Actor authorization still belongs in the future trusted application service.
create or replace function public.petsy_guard_provider_application()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.petsy_accounts
    where id = new.applicant_id and active_role = new.intended_role
      and not migration_resolution_required) then
    raise exception 'Provider application requires a matching resolved account role';
  end if;
  if tg_op = 'UPDATE' then
    if new.applicant_id is distinct from old.applicant_id or
       new.intended_role is distinct from old.intended_role then
      raise exception 'Provider application identity and role cannot change';
    end if;
    if new.submitted_information is distinct from old.submitted_information and
       old.application_status not in ('draft', 'changes_requested') then
      raise exception 'Application information cannot change during review';
    end if;
    if new.application_status is distinct from old.application_status and not (
      old.application_status = 'draft' and new.application_status = 'submitted' or
      old.application_status = 'submitted' and new.application_status = 'under_review' or
      old.application_status = 'under_review' and new.application_status in
        ('changes_requested', 'approved', 'rejected') or
      old.application_status = 'changes_requested' and new.application_status = 'submitted'
    ) then
      raise exception 'Invalid provider application status transition';
    end if;
  end if;
  return new;
end;
$$;
create trigger petsy_guard_provider_application
  before insert or update on public.petsy_provider_applications
  for each row execute function public.petsy_guard_provider_application();

-- Append review decisions as separate events. Future Admin APIs must verify
-- the authenticated actor and update the application in one transaction.
create table if not exists public.petsy_provider_application_reviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.petsy_provider_applications(id)
    on delete restrict,
  admin_id uuid not null references public.petsy_accounts(id) on delete restrict,
  decision text not null check (decision in ('changes_requested', 'approved', 'rejected')),
  reason text,
  reviewed_at timestamptz not null default now(),
  check (decision not in ('changes_requested', 'rejected') or
    nullif(btrim(reason), '') is not null)
);
create index if not exists petsy_provider_application_reviews_application_idx
  on public.petsy_provider_application_reviews(application_id, reviewed_at desc);

create or replace function public.petsy_guard_provider_application_review()
returns trigger language plpgsql as $$
begin
  if tg_op <> 'INSERT' then
    raise exception 'Provider application review history is append-only';
  end if;
  if not exists (select 1 from public.petsy_accounts
                 where id = new.admin_id and active_role = 'admin') then
    raise exception 'An Admin account is required for provider review';
  end if;
  return new;
end;
$$;
drop trigger if exists petsy_guard_provider_application_review
  on public.petsy_provider_application_reviews;
create trigger petsy_guard_provider_application_review
  before insert or update or delete on public.petsy_provider_application_reviews
  for each row execute function public.petsy_guard_provider_application_review();

revoke all on public.petsy_provider_applications,
  public.petsy_provider_application_reviews from public, anon, authenticated;
alter table public.petsy_provider_applications enable row level security;
alter table public.petsy_provider_application_reviews enable row level security;
commit;
