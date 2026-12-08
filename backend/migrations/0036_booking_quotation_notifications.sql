begin;

alter table public.petsy_notifications
  drop constraint petsy_notifications_kind_check,
  add constraint petsy_notifications_kind_check check (kind in (
    'booking_requested', 'booking_quoted', 'booking_accepted', 'booking_declined',
    'booking_cancelled', 'booking_completed', 'business_inquiry', 'provider_application_update'
  ));

insert into public.petsy_notifications (recipient_id, recipient_role, kind, reference_id)
select booking.owner_id, 'pet_owner', 'booking_quoted', booking.id
from public.petsy_bookings booking
join lateral (
  select quote.id from public.petsy_booking_quotes quote
  where quote.booking_id = booking.id order by quote.version desc limit 1
) latest on true
where booking.status = 'pending' and not exists (
  select 1 from public.petsy_booking_quote_responses response
  where response.quote_id = latest.id and response.actor_id = booking.owner_id
);

commit;
