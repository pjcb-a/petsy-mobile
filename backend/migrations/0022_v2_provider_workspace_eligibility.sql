-- Apply after 0021 with the matching API/mobile release. Workspace access
-- requires authorized activation; public listing/booking keeps its stricter gate.
begin;
create or replace function public.petsy_provider_workspace_eligible(provider_id uuid)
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
      and (account.active_role = 'pet_sitter' and exists (
        select 1 from public.petsy_sitter_profiles sitter
        where sitter.account_id = account.id
          and (sitter.provider_classification = 'organization'
            and nullif(trim(sitter.profile->>'name'), '') is not null
            and nullif(trim(sitter.profile->>'address'), '') is not null
            and nullif(trim(sitter.profile->>'description'), '') is not null
           or sitter.provider_classification = 'independent'
            and jsonb_typeof(sitter.profile->'listing') = 'object'
            and jsonb_typeof(sitter.profile->'schedule') = 'object'))
        or account.active_role = 'pet_business_owner' and exists (
          select 1 from public.petsy_businesses business
          where business.account_id = account.id))
  );
$$;
revoke all on function public.petsy_provider_workspace_eligible(uuid) from public, anon, authenticated;

-- Catalog images remain private to their provider. Prevent the owner Storage
-- delete policy from removing an image referenced by any immutable version.
create or replace function public.petsy_catalog_image_referenced(image_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.petsy_provider_catalog_versions catalog_version
    where catalog_version.provider_id::text = split_part(image_path, '/', 2)
      and catalog_version.catalog @> jsonb_build_object('services', jsonb_build_array(
        jsonb_build_object('imagePaths', jsonb_build_array(image_path))))
  );
$$;
revoke all on function public.petsy_catalog_image_referenced(text) from public, anon, authenticated;
grant execute on function public.petsy_catalog_image_referenced(text) to authenticated;

drop policy if exists "petsy_profile_images_owner_delete" on storage.objects;
create policy "petsy_profile_images_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'petsy-profile-images'
    and (storage.foldername(name))[1] in ('sitter', 'business')
    and (storage.foldername(name))[2] = (select auth.uid()::text)
    and public.petsy_can_upload_profile_image((storage.foldername(name))[1])
    and not public.petsy_published_profile_image(name)
    and not public.petsy_catalog_image_referenced(name));
commit;
