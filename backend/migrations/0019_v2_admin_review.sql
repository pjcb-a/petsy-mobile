-- Apply after 0018 with the Phase 04 API. No account or provider is activated.
begin;

alter table public.petsy_provider_application_reviews
  drop constraint if exists petsy_provider_application_reviews_decision_check;
alter table public.petsy_provider_application_reviews
  add constraint petsy_provider_application_reviews_decision_check
  check (decision in ('under_review', 'changes_requested', 'approved', 'rejected'));

alter table public.petsy_provider_status_audit
  drop constraint if exists petsy_provider_status_audit_status_kind_check;
alter table public.petsy_provider_status_audit
  add constraint petsy_provider_status_audit_status_kind_check
  check (status_kind in ('verification', 'partnership', 'operational', 'launch'));
alter table public.petsy_provider_status_audit
  drop constraint if exists petsy_provider_status_audit_check;
alter table public.petsy_provider_status_audit
  add constraint petsy_provider_status_audit_check check (
    status_kind = 'verification' and next_value in ('unverified', 'pending', 'verified', 'revoked') or
    status_kind = 'partnership' and next_value in ('non_partner', 'active_partner', 'former_partner') or
    status_kind = 'operational' and next_value in ('inactive', 'active', 'suspended') or
    status_kind = 'launch' and next_value in ('true', 'false')
  );

alter table public.petsy_notifications
  drop constraint if exists petsy_notifications_kind_check;
alter table public.petsy_notifications
  add constraint petsy_notifications_kind_check
  check (kind in ('booking_requested', 'booking_accepted', 'booking_declined',
    'booking_cancelled', 'booking_completed', 'business_inquiry', 'provider_application_update'));

commit;
