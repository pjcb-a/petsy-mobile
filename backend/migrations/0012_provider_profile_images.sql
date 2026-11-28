-- Apply after 0011_navigation_notifications.sql.
-- Sitter pictures live in the sitter profile JSON; business logos have their own column.
alter table public.petsy_businesses
  add column if not exists logo_path text;

alter table public.petsy_businesses
  add constraint petsy_businesses_logo_path_format
  check (logo_path is null or (
    logo_path like 'business/' || account_id::text || '/%'
    and logo_path ~ '^business/[0-9a-f-]{36}/[a-z0-9-]{10,64}\.(jpg|png|webp|heic)$'));

alter table public.petsy_sitter_profiles
  add constraint petsy_sitter_profiles_photo_path_format
  check (profile->>'photoPath' is null or (
    profile->>'photoPath' like 'sitter/' || account_id::text || '/%'
    and profile->>'photoPath' ~ '^sitter/[0-9a-f-]{36}/[a-z0-9-]{10,64}\.(jpg|png|webp|heic)$'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('petsy-profile-images', 'petsy-profile-images', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- The app publishes a profile by saving its listing. Unreferenced uploads are private.
create or replace function public.petsy_published_profile_image(image_path text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.petsy_sitter_profiles
    where profile->>'photoPath' = image_path
      and image_path like 'sitter/' || account_id::text || '/%'
  ) or exists (
    select 1 from public.petsy_businesses
    where logo_path = image_path
      and image_path like 'business/' || account_id::text || '/%'
  );
$$;
revoke all on function public.petsy_published_profile_image(text) from public;
grant execute on function public.petsy_published_profile_image(text) to anon, authenticated;

create or replace function public.petsy_can_upload_profile_image(image_kind text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.petsy_accounts
    where id = (select auth.uid())
      and active_role = case image_kind
        when 'sitter' then 'sitter'
        when 'business' then 'pet-business'
        else null end);
$$;
revoke all on function public.petsy_can_upload_profile_image(text) from public;
grant execute on function public.petsy_can_upload_profile_image(text) to authenticated;

create policy "petsy_profile_images_published_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'petsy-profile-images'
    and public.petsy_published_profile_image(name));

create policy "petsy_profile_images_owner_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'petsy-profile-images'
    and (storage.foldername(name))[1] in ('sitter', 'business')
    and (storage.foldername(name))[2] = (select auth.uid()::text));

create policy "petsy_profile_images_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'petsy-profile-images'
    and (storage.foldername(name))[1] in ('sitter', 'business')
    and (storage.foldername(name))[2] = (select auth.uid()::text)
    and name ~ '^(sitter|business)/[0-9a-f-]{36}/[a-z0-9-]{10,64}\.(jpg|png|webp|heic)$'
    and public.petsy_can_upload_profile_image((storage.foldername(name))[1]));

create policy "petsy_profile_images_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'petsy-profile-images'
    and (storage.foldername(name))[1] in ('sitter', 'business')
    and (storage.foldername(name))[2] = (select auth.uid()::text)
    and not public.petsy_published_profile_image(name));
