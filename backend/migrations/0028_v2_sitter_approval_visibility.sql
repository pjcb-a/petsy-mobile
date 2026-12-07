-- Apply after 0027. Keep business eligibility and historical provider states intact.
begin;

create or replace function public.petsy_provider_workspace_eligible(provider_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.petsy_accounts account
    join public.petsy_provider_statuses state on state.account_id = account.id
    join public.petsy_sitter_profiles sitter on sitter.account_id = account.id
    where account.id = provider_id and account.active_role = 'pet_sitter'
      and not account.migration_resolution_required
      and state.operational_status <> 'suspended'
      and state.onboarding_completed_at is not null
      and (state.authorized_approval_at is not null or exists (
        select 1 from public.petsy_provider_applications application
        where application.id = state.approved_application_id
          and application.applicant_id = account.id
          and application.intended_role = 'pet_sitter'
          and application.application_status = 'approved'))
      and sitter.provider_classification in ('independent', 'organization')
      and length(trim(sitter.profile->>'name')) >= 2
      and length(trim(sitter.profile->>'address')) >= 5
      and length(trim(sitter.profile->>'description')) >= 20
  ) or exists (
    select 1 from public.petsy_accounts account
    join public.petsy_provider_statuses state on state.account_id = account.id
    join public.petsy_businesses business on business.account_id = account.id
    where account.id = provider_id and account.active_role = 'pet_business_owner'
      and not account.migration_resolution_required
      and state.onboarding_completed_at is not null
      and (state.authorized_approval_at is not null or exists (
        select 1 from public.petsy_provider_applications application
        where application.id = state.approved_application_id
          and application.applicant_id = account.id
          and application.application_status = 'approved'))
      and state.verification_status = 'verified'
      and state.operational_status = 'active'
  );
$$;

create or replace function public.petsy_provider_public_eligible(provider_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.petsy_provider_statuses state
    join public.petsy_sitter_profiles sitter on sitter.account_id = state.account_id
    where state.account_id = provider_id and state.launch_eligible
      and public.petsy_provider_workspace_eligible(provider_id)
      and jsonb_typeof(sitter.profile->'listing') = 'object'
      and jsonb_typeof(sitter.profile->'schedule') = 'object'
  ) or exists (
    select 1 from public.petsy_accounts account
    join public.petsy_provider_statuses state on state.account_id = account.id
    join public.petsy_businesses business on business.account_id = account.id
    where account.id = provider_id and account.active_role = 'pet_business_owner'
      and not account.migration_resolution_required
      and state.onboarding_completed_at is not null
      and (state.authorized_approval_at is not null or exists (
        select 1 from public.petsy_provider_applications application
        where application.id = state.approved_application_id
          and application.applicant_id = account.id
          and application.application_status = 'approved'))
      and state.verification_status = 'verified'
      and state.operational_status = 'active'
      and state.launch_eligible
  );
$$;

create or replace function public.petsy_provider_listing_eligible(provider_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.petsy_provider_public_eligible(provider_id);
$$;

commit;
