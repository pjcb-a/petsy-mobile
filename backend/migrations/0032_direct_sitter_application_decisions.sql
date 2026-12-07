-- Align the application trigger with the Admin API's direct Pet Sitter
-- submitted -> approved/rejected decision path. Apply after 0031.
begin;

create or replace function public.petsy_guard_provider_application()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.petsy_accounts
    where id = new.applicant_id and active_role = new.intended_role
      and not migration_resolution_required) then
    raise exception 'Provider application requires a matching resolved account role';
  end if;
  if tg_op = 'UPDATE' then
    if new.applicant_id is distinct from old.applicant_id or
       new.intended_role is distinct from old.intended_role then
      raise exception 'Provider application identity and role cannot change';
    end if;
    if new.submitted_information is distinct from old.submitted_information and
       old.application_status not in ('draft', 'changes_requested') then
      raise exception 'Application information cannot change during review';
    end if;
    if new.application_status is distinct from old.application_status and not (
      old.application_status = 'draft' and new.application_status = 'submitted' or
      old.application_status = 'submitted' and new.application_status = 'under_review' or
      old.application_status = 'submitted' and new.intended_role = 'pet_sitter' and
        new.application_status in ('approved', 'rejected') or
      old.application_status = 'under_review' and new.application_status in
        ('changes_requested', 'approved', 'rejected') or
      old.application_status = 'changes_requested' and new.application_status = 'submitted'
    ) then
      raise exception 'Invalid provider application status transition';
    end if;
  end if;
  return new;
end;
$$;

commit;
