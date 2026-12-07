-- Apply after 0025 with the PS.2 frontend. Existing accounts and profiles are unchanged.
-- Public signup may select only the Pet Sitter or Pet Business role; Admin remains trusted-only.
begin;

create or replace function public.petsy_create_account_for_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  assigned_role text;
  sitter_type text;
  public_sitter_signup boolean;
begin
  public_sitter_signup := new.raw_app_meta_data->>'petsy_account_role' is null
    and new.raw_user_meta_data->>'petsy_registration_kind' = 'pet_sitter';
  assigned_role := new.raw_app_meta_data->>'petsy_account_role';
  if assigned_role is null then
    assigned_role := case new.raw_user_meta_data->>'petsy_registration_kind'
      when 'pet_sitter' then 'pet_sitter'
      when 'pet_business_owner' then 'pet_business_owner'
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

commit;
