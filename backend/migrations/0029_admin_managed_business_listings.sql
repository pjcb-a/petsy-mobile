-- Apply after 0028. Business listings are created and published by Admin.
begin;

create table if not exists public.petsy_admin_businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  description text not null check (char_length(btrim(description)) between 10 and 500),
  address text not null check (char_length(btrim(address)) between 5 and 200),
  image_paths jsonb not null default '[]'::jsonb check (jsonb_typeof(image_paths) = 'array'),
  logo_path text,
  services jsonb not null check (jsonb_typeof(services) = 'array'),
  image_owner_id uuid not null,
  created_by uuid,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.petsy_admin_businesses
  (id, name, description, address, image_paths, logo_path, services,
   image_owner_id, is_public, created_at, updated_at)
select business.account_id, business.name, business.description, business.address,
  coalesce(business.image_paths, '[]'::jsonb), business.logo_path, business.services,
  business.account_id, public.petsy_provider_public_eligible(business.account_id),
  business.updated_at, business.updated_at
from public.petsy_businesses business
on conflict (id) do nothing;

create table if not exists public.petsy_admin_business_audit (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.petsy_admin_businesses(id) on delete restrict,
  admin_id uuid not null references public.petsy_accounts(id) on delete restrict,
  action text not null check (action in ('created', 'visibility_changed')),
  previous_visibility boolean,
  next_visibility boolean not null,
  created_at timestamptz not null default now()
);

alter table public.petsy_business_reviews
  drop constraint if exists petsy_business_reviews_business_owner_id_fkey;
alter table public.petsy_business_reviews
  add constraint petsy_business_reviews_business_owner_id_fkey
  foreign key (business_owner_id) references public.petsy_admin_businesses(id) on delete restrict;

alter table public.petsy_admin_businesses enable row level security;
alter table public.petsy_admin_business_audit enable row level security;
revoke all on public.petsy_admin_businesses, public.petsy_admin_business_audit
  from public, anon, authenticated;

create or replace function public.petsy_create_account_for_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  assigned_role text;
  sitter_type text;
  public_sitter_signup boolean;
begin
  if new.raw_app_meta_data->>'petsy_account_role' is null
    and new.raw_user_meta_data->>'petsy_registration_kind' = 'pet_business_owner' then
    raise exception 'Pet Business accounts are provisioned by Admin';
  end if;
  public_sitter_signup := new.raw_app_meta_data->>'petsy_account_role' is null
    and new.raw_user_meta_data->>'petsy_registration_kind' = 'pet_sitter';
  assigned_role := new.raw_app_meta_data->>'petsy_account_role';
  if assigned_role is null then
    assigned_role := case new.raw_user_meta_data->>'petsy_registration_kind'
      when 'pet_sitter' then 'pet_sitter'
      else 'pet_owner' end;
  end if;
  if assigned_role not in ('pet_owner', 'pet_sitter', 'pet_business_owner', 'admin') then
    raise exception 'Invalid Petsy account provisioning role';
  end if;
  if public_sitter_signup then
    sitter_type := new.raw_user_meta_data->>'petsy_provider_type';
    if sitter_type is null or sitter_type not in ('independent', 'organization') then
      raise exception 'Select a valid Pet Sitter provider classification';
    end if;
  end if;
  insert into public.petsy_accounts (id, active_role) values (new.id, assigned_role);
  if public_sitter_signup then
    insert into public.petsy_sitter_profiles (account_id, provider_classification, profile)
      values (new.id, sitter_type, '{}'::jsonb);
  end if;
  return new;
end;
$$;
revoke all on function public.petsy_create_account_for_auth_user() from public, anon, authenticated;

create or replace function public.petsy_published_profile_image(image_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.petsy_sitter_profiles sitter
    where sitter.profile->>'photoPath' = image_path
      and image_path like 'sitter/' || sitter.account_id::text || '/%'
      and public.petsy_provider_listing_eligible(sitter.account_id)
  ) or exists (
    select 1 from public.petsy_admin_businesses business
    where business.logo_path = image_path
      and image_path like 'business/' || business.image_owner_id::text || '/%'
      and business.is_public
  );
$$;
revoke all on function public.petsy_published_profile_image(text) from public, anon, authenticated;
grant execute on function public.petsy_published_profile_image(text) to anon, authenticated;

create or replace function public.petsy_can_upload_profile_image(image_kind text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.petsy_accounts
    where id = (select auth.uid()) and not migration_resolution_required
      and (image_kind = 'sitter' and active_role = 'pet_sitter'
        or image_kind = 'business' and active_role = 'admin'));
$$;

create or replace function public.petsy_can_manage_business_image()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.petsy_accounts
    where id = (select auth.uid()) and not migration_resolution_required
      and active_role = 'admin');
$$;

drop policy if exists "petsy_business_images_authenticated_read" on storage.objects;
create policy "petsy_business_images_authenticated_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'petsy-business-images'
    and (public.petsy_can_manage_business_image()
      or exists (select 1 from public.petsy_admin_businesses business
        where business.image_owner_id::text = (storage.foldername(name))[1]
          and business.is_public)));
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
