-- Legacy rows retain NULL image_paths until the business owner saves the listing.
alter table public.petsy_businesses
  add column if not exists image_paths jsonb;
alter table public.petsy_businesses
  add constraint petsy_businesses_image_paths_array
  check (image_paths is null or jsonb_typeof(image_paths) = 'array');

-- Listings are visible to signed-in users. Only an owner can add/remove files
-- inside their own folder. Objects use immutable, random names.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('petsy-business-images', 'petsy-business-images', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "petsy_business_images_authenticated_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'petsy-business-images');

create policy "petsy_business_images_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'petsy-business-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "petsy_business_images_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'petsy-business-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text));
