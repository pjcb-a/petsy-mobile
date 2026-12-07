-- Apply after 0026 with the matching API release. Organization profiles may be
-- discovered after activation; the existing booking eligibility gate remains.
begin;

create or replace function public.petsy_provider_listing_eligible(provider_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.petsy_provider_public_eligible(provider_id) or exists (
    select 1 from public.petsy_accounts account
    join public.petsy_provider_statuses state on state.account_id = account.id
    join public.petsy_sitter_profiles sitter on sitter.account_id = account.id
    where account.id = provider_id and account.active_role = 'pet_sitter'
      and not account.migration_resolution_required
      and sitter.provider_classification = 'organization'
      and state.onboarding_completed_at is not null
      and (state.authorized_approval_at is not null or exists (
        select 1 from public.petsy_provider_applications application
        where application.id = state.approved_application_id
          and application.applicant_id = account.id
          and application.application_status = 'approved'))
      and state.verification_status = 'verified'
      and state.operational_status = 'active'
      and state.launch_eligible
      and length(trim(sitter.profile->>'name')) >= 2
      and length(trim(sitter.profile->>'address')) >= 5
      and length(trim(sitter.profile->>'description')) >= 20
  );
$$;
revoke all on function public.petsy_provider_listing_eligible(uuid) from public, anon, authenticated;
grant execute on function public.petsy_provider_listing_eligible(uuid) to anon, authenticated;

create or replace function public.petsy_published_profile_image(image_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.petsy_sitter_profiles sitter
    where sitter.profile->>'photoPath' = image_path
      and image_path like 'sitter/' || sitter.account_id::text || '/%'
      and public.petsy_provider_listing_eligible(sitter.account_id)
  ) or exists (
    select 1 from public.petsy_businesses business
    where business.logo_path = image_path
      and image_path like 'business/' || business.account_id::text || '/%'
      and public.petsy_provider_public_eligible(business.account_id)
  );
$$;

create or replace function public.petsy_published_catalog_image(image_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.petsy_provider_catalog_versions catalog_version
    join public.petsy_accounts account on account.id = catalog_version.provider_id
      and account.active_role = 'pet_sitter' and not account.migration_resolution_required
    cross join lateral pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(catalog_version.catalog->'services') = 'array'
        then catalog_version.catalog->'services' else '[]'::jsonb end) as service(value)
    where catalog_version.provider_id::text = split_part(image_path, '/', 2)
      and image_path like 'sitter/' || catalog_version.provider_id::text || '/%'
      and catalog_version.version = (
        select max(latest.version) from public.petsy_provider_catalog_versions latest
        where latest.provider_id = catalog_version.provider_id)
      and public.petsy_provider_listing_eligible(catalog_version.provider_id)
      and service.value->>'active' = 'true'
      and service.value->'imagePaths' ? image_path
  );
$$;
commit;
