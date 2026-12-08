-- Store the payment instructions supplied for the existing Pet Nanny - Bicol
-- organization profile. This does not change the provider's operational or
-- public-visibility status. Apply after 0036.
begin;

do $$
declare
  matched_count integer;
begin
  update public.petsy_sitter_profiles
  set profile = profile || jsonb_build_object(
    'contactEmail', coalesce(nullif(profile->>'contactEmail', ''), 'petnannybicol@gmail.com'),
    'facebookUrl', coalesce(nullif(profile->>'facebookUrl', ''), 'https://www.facebook.com/profile.php?id=61591940078723'),
    'paymentInfo', jsonb_build_object(
      'bankName', 'BDO',
      'bankAccountNumber', '008470155348',
      'bankAccountName', 'Isabela Krizzia Joyce A. Magnampo',
      'gcashNumber', '+639569025256',
      'gcashAccountName', 'Isabela Krizzia Joyce A. Magnampo',
      'depositInstruction', 'A 50% deposit is required prior to booking confirmation to secure your dates.',
      'finalBalanceInstruction', 'The remaining balance is due upon arrival of Pet Nanny (1st day of Meet and Greet).'
    )
  ), updated_at = now()
  where provider_classification = 'organization'
    and profile->>'name' = 'Pet Nanny - Bicol';

  get diagnostics matched_count = row_count;
  if matched_count <> 1 then
    raise exception 'Expected one Pet Nanny - Bicol organization profile; found %', matched_count;
  end if;
end
$$;

commit;
