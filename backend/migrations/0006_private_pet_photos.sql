-- Private pet photos are readable, uploadable, and removable only by their owner.
-- The client writes objects at <auth user id>/<random uuid>.<extension>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('petsy-pet-photos', 'petsy-pet-photos', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "petsy_pet_photos_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'petsy-pet-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "petsy_pet_photos_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'petsy-pet-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "petsy_pet_photos_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'petsy-pet-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text));
