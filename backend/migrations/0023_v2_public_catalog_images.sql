-- Apply after 0022 with the matching API/mobile release. Only images on
-- active services in the latest catalog of a publicly eligible provider read.
begin;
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
      and public.petsy_provider_public_eligible(catalog_version.provider_id)
      and service.value->>'active' = 'true'
      and service.value->'imagePaths' ? image_path
  );
$$;
revoke all on function public.petsy_published_catalog_image(text) from public, anon, authenticated;
grant execute on function public.petsy_published_catalog_image(text) to anon, authenticated;
drop policy if exists "petsy_profile_images_catalog_read" on storage.objects;
create policy "petsy_profile_images_catalog_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'petsy-profile-images'
    and public.petsy_published_catalog_image(name));
commit;
