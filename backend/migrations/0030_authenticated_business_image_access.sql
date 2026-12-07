-- Apply after 0029. Public business image reads must bypass the listing
-- table's RLS when Storage evaluates an image policy.
begin;

create or replace function public.petsy_published_business_image(image_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.petsy_admin_businesses business
    where business.is_public
      and business.image_owner_id::text = pg_catalog.split_part(image_path, '/', 1)
      and (
        business.image_paths ? image_path
        or exists (
          select 1
          from pg_catalog.jsonb_array_elements(
            case when pg_catalog.jsonb_typeof(business.services) = 'array'
              then business.services else '[]'::jsonb end
          ) as service(value)
          where service.value->'imagePaths' ? image_path
        )
      )
  );
$$;
revoke all on function public.petsy_published_business_image(text) from public, anon, authenticated;
grant execute on function public.petsy_published_business_image(text) to anon, authenticated;

drop policy if exists "petsy_business_images_public_read" on storage.objects;
drop policy if exists "petsy_business_images_authenticated_read" on storage.objects;
create policy "petsy_business_images_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'petsy-business-images'
    and (public.petsy_can_manage_business_image()
      or public.petsy_published_business_image(name)));

commit;
