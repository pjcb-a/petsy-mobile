-- Apply after 0017 together with the Phase 03 API and mobile release.
-- This migration is intentionally not a backfill of existing auth users.
begin;

alter table public.petsy_provider_statuses
  add column if not exists launch_eligible boolean not null default false;

-- Public sign-up cannot set app_metadata. Trusted Auth Admin provisioning can
-- set petsy_account_role when it creates a provider or Admin identity.
create or replace function public.petsy_create_account_for_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare assigned_role text;
begin
  assigned_role := coalesce(new.raw_app_meta_data->>'petsy_account_role', 'pet_owner');
  if assigned_role not in ('pet_owner', 'pet_sitter', 'pet_business_owner', 'admin') then
    raise exception 'Invalid Petsy account provisioning role';
  end if;
  insert into public.petsy_accounts (id, active_role) values (new.id, assigned_role);
  return new;
end;
$$;
revoke all on function public.petsy_create_account_for_auth_user() from public, anon, authenticated;
drop trigger if exists petsy_create_account_for_auth_user on auth.users;
create trigger petsy_create_account_for_auth_user
  after insert on auth.users for each row
  execute function public.petsy_create_account_for_auth_user();

-- Existing notifications keep their identity and read state.
alter table public.petsy_notifications
  drop constraint if exists petsy_notifications_recipient_role_check;
update public.petsy_notifications set recipient_role = case recipient_role
  when 'owner' then 'pet_owner'
  when 'sitter' then 'pet_sitter'
  when 'pet-business' then 'pet_business_owner'
  else recipient_role end;
alter table public.petsy_notifications
  add constraint petsy_notifications_recipient_role_check
  check (recipient_role in ('pet_owner', 'pet_sitter', 'pet_business_owner'));

create or replace function public.petsy_notify_booking() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    insert into public.petsy_notifications(recipient_id, recipient_role, kind, reference_id)
    values (new.sitter_id, 'pet_sitter', 'booking_requested', new.id);
  elsif new.status is distinct from old.status then
    if new.status in ('accepted', 'declined') then
      insert into public.petsy_notifications(recipient_id, recipient_role, kind, reference_id)
      values (new.owner_id, 'pet_owner', 'booking_' || new.status, new.id);
    elsif new.status in ('cancelled', 'completed') then
      insert into public.petsy_notifications(recipient_id, recipient_role, kind, reference_id)
      values (new.sitter_id, 'pet_sitter', 'booking_' || new.status, new.id);
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.petsy_notify_business_inquiry() returns trigger
language plpgsql as $$
begin
  insert into public.petsy_notifications(recipient_id, recipient_role, kind, reference_id)
  values (new.business_owner_id, 'pet_business_owner', 'business_inquiry', new.id);
  return new;
end;
$$;

-- Every gate is independent: role, restriction, onboarding, approval,
-- verification, operation, profile, and launch designation.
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
          and sitter.provider_classification is not null)
        or account.active_role = 'pet_business_owner' and exists (
          select 1 from public.petsy_businesses business
          where business.account_id = account.id))
  );
$$;
revoke all on function public.petsy_provider_public_eligible(uuid) from public, anon, authenticated;
grant execute on function public.petsy_provider_public_eligible(uuid) to anon, authenticated;

create or replace function public.petsy_published_profile_image(image_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.petsy_sitter_profiles sitter
    where sitter.profile->>'photoPath' = image_path
      and image_path like 'sitter/' || sitter.account_id::text || '/%'
      and public.petsy_provider_public_eligible(sitter.account_id)
  ) or exists (
    select 1 from public.petsy_businesses business
    where business.logo_path = image_path
      and image_path like 'business/' || business.account_id::text || '/%'
      and public.petsy_provider_public_eligible(business.account_id)
  );
$$;

create or replace function public.petsy_can_upload_profile_image(image_kind text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.petsy_accounts
    where id = (select auth.uid()) and not migration_resolution_required
      and active_role = case image_kind
        when 'sitter' then 'pet_sitter'
        when 'business' then 'pet_business_owner'
        else null end);
$$;

-- Existing owner-folder policies must also honor the resolved account role.
drop policy if exists "petsy_profile_images_owner_read" on storage.objects;
create policy "petsy_profile_images_owner_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'petsy-profile-images'
    and (storage.foldername(name))[1] in ('sitter', 'business')
    and (storage.foldername(name))[2] = (select auth.uid()::text)
    and public.petsy_can_upload_profile_image((storage.foldername(name))[1]));
drop policy if exists "petsy_profile_images_owner_delete" on storage.objects;
create policy "petsy_profile_images_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'petsy-profile-images'
    and (storage.foldername(name))[1] in ('sitter', 'business')
    and (storage.foldername(name))[2] = (select auth.uid()::text)
    and public.petsy_can_upload_profile_image((storage.foldername(name))[1])
    and not public.petsy_published_profile_image(name));

create or replace function public.petsy_can_manage_owner_image()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.petsy_accounts
    where id = (select auth.uid()) and not migration_resolution_required
      and active_role = 'pet_owner');
$$;
revoke all on function public.petsy_can_manage_owner_image() from public;
grant execute on function public.petsy_can_manage_owner_image() to authenticated;
drop policy if exists "petsy_pet_photos_owner_insert" on storage.objects;
create policy "petsy_pet_photos_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'petsy-pet-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and public.petsy_can_manage_owner_image());
drop policy if exists "petsy_pet_photos_owner_select" on storage.objects;
create policy "petsy_pet_photos_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'petsy-pet-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and public.petsy_can_manage_owner_image());
drop policy if exists "petsy_pet_photos_owner_delete" on storage.objects;
create policy "petsy_pet_photos_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'petsy-pet-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and public.petsy_can_manage_owner_image());

create or replace function public.petsy_can_manage_business_image()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.petsy_accounts
    where id = (select auth.uid()) and not migration_resolution_required
      and active_role = 'pet_business_owner');
$$;
revoke all on function public.petsy_can_manage_business_image() from public;
grant execute on function public.petsy_can_manage_business_image() to authenticated;
drop policy if exists "petsy_business_images_authenticated_read" on storage.objects;
create policy "petsy_business_images_authenticated_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'petsy-business-images'
    and (public.petsy_can_manage_business_image()
      and (storage.foldername(name))[1] = (select auth.uid()::text)
      or exists (select 1 from public.petsy_businesses business
        where business.account_id::text = (storage.foldername(name))[1]
          and public.petsy_provider_public_eligible(business.account_id))));
drop policy if exists "petsy_business_images_owner_insert" on storage.objects;
create policy "petsy_business_images_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'petsy-business-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and public.petsy_can_manage_business_image());
drop policy if exists "petsy_business_images_owner_delete" on storage.objects;
create policy "petsy_business_images_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'petsy-business-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and public.petsy_can_manage_business_image());

commit;
