-- Provider applications are owned by the applicant account. Remove them when
-- the account is deleted. Apply after 0030.
begin;

alter table public.petsy_provider_applications
  drop constraint petsy_provider_applications_applicant_id_fkey;

alter table public.petsy_provider_applications
  add constraint petsy_provider_applications_applicant_id_fkey
  foreign key (applicant_id)
  references public.petsy_accounts(id)
  on delete cascade;

commit;
