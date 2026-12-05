-- Apply after 0019 with the Phase 05 API/mobile release. No existing account
-- role, profile, booking, or application is rewritten by this migration.
begin;

-- Ordinary signup remains Pet Owner unless it uses the dedicated business
-- registration marker. Only a server-controlled Auth app_metadata role may
-- provision a sitter or Admin. Later user_metadata edits cannot change the
-- persisted account role because this trigger runs only on Auth insertion.
create or replace function public.petsy_create_account_for_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare assigned_role text;
begin
  assigned_role := new.raw_app_meta_data->>'petsy_account_role';
  if assigned_role is null then
    assigned_role := case new.raw_user_meta_data->>'petsy_registration_kind'
      when 'pet_business_owner' then 'pet_business_owner'
      else 'pet_owner' end;
  end if;
  if assigned_role not in ('pet_owner', 'pet_sitter', 'pet_business_owner', 'admin') then
    raise exception 'Invalid Petsy account provisioning role';
  end if;
  insert into public.petsy_accounts (id, active_role) values (new.id, assigned_role);
  return new;
end;
$$;
revoke all on function public.petsy_create_account_for_auth_user() from public, anon, authenticated;

-- Freeze reviewed provider details while an application is submitted or
-- under review. A correction request reopens editing through approved states.
create or replace function public.petsy_guard_provider_profile_review()
returns trigger language plpgsql as $$
declare review_state text;
begin
  select application_status into review_state
    from public.petsy_provider_applications where applicant_id = new.account_id
    order by created_at desc limit 1 for share;
  if review_state in ('submitted', 'under_review') then
    raise exception 'Provider profile is locked during application review';
  end if;
  return new;
end;
$$;
revoke all on function public.petsy_guard_provider_profile_review() from public, anon, authenticated;
drop trigger if exists petsy_guard_sitter_profile_review on public.petsy_sitter_profiles;
create trigger petsy_guard_sitter_profile_review before insert or update
  on public.petsy_sitter_profiles for each row execute function public.petsy_guard_provider_profile_review();
drop trigger if exists petsy_guard_business_profile_review on public.petsy_businesses;
create trigger petsy_guard_business_profile_review before insert or update
  on public.petsy_businesses for each row execute function public.petsy_guard_provider_profile_review();

-- Organization application details intentionally lack individual sitter
-- prices and schedules. Such a profile cannot be published or booked until a
-- later approved booking policy supplies a complete listing and schedule.
create or replace function public.petsy_provider_public_eligible(provider_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.petsy_accounts account
    join public.petsy_provider_statuses state on state.account_id = account.id
    where account.id = provider_id
      and account.active_role in ('pet_sitter', 'pet_business_owner')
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
      and (account.active_role = 'pet_sitter' and exists (
        select 1 from public.petsy_sitter_profiles sitter
        where sitter.account_id = account.id
          and sitter.provider_classification is not null
          and jsonb_typeof(sitter.profile->'listing') = 'object'
          and jsonb_typeof(sitter.profile->'schedule') = 'object')
        or account.active_role = 'pet_business_owner' and exists (
          select 1 from public.petsy_businesses business
          where business.account_id = account.id))
  );
$$;
revoke all on function public.petsy_provider_public_eligible(uuid) from public, anon, authenticated;
grant execute on function public.petsy_provider_public_eligible(uuid) to anon, authenticated;

commit;
