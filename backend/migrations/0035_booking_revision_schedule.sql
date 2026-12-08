begin;

alter table public.petsy_booking_quote_responses
  add column proposed_schedule jsonb,
  add constraint petsy_booking_quote_responses_proposed_schedule_check
    check (proposed_schedule is null or (action = 'revision_requested' and jsonb_typeof(proposed_schedule) = 'object'));

commit;
