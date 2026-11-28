-- Apply after 0010_email_notifications.sql.
alter table public.petsy_business_inquiries
  add column if not exists handled_at timestamptz;

create index if not exists petsy_business_inquiries_pending_idx
  on public.petsy_business_inquiries(business_owner_id)
  where handled_at is null;

create table if not exists public.petsy_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.petsy_accounts(id) on delete cascade,
  recipient_role text not null check (recipient_role in ('owner', 'sitter', 'pet-business')),
  kind text not null check (kind in ('booking_requested', 'booking_accepted', 'booking_declined', 'booking_cancelled', 'booking_completed', 'business_inquiry')),
  reference_id uuid not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists petsy_notifications_recipient_idx
  on public.petsy_notifications(recipient_id, recipient_role, created_at desc);
create index if not exists petsy_notifications_unread_idx
  on public.petsy_notifications(recipient_id, recipient_role)
  where read_at is null;

revoke all on public.petsy_notifications from public, anon, authenticated;
alter table public.petsy_notifications enable row level security;

create or replace function public.petsy_notify_booking() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    insert into public.petsy_notifications(recipient_id, recipient_role, kind, reference_id)
    values (new.sitter_id, 'sitter', 'booking_requested', new.id);
  elsif new.status is distinct from old.status then
    if new.status in ('accepted', 'declined') then
      insert into public.petsy_notifications(recipient_id, recipient_role, kind, reference_id)
      values (new.owner_id, 'owner', 'booking_' || new.status, new.id);
    elsif new.status in ('cancelled', 'completed') then
      insert into public.petsy_notifications(recipient_id, recipient_role, kind, reference_id)
      values (new.sitter_id, 'sitter', 'booking_' || new.status, new.id);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists petsy_booking_notification on public.petsy_bookings;
create trigger petsy_booking_notification after insert or update of status
  on public.petsy_bookings for each row execute function public.petsy_notify_booking();

create or replace function public.petsy_notify_business_inquiry() returns trigger
language plpgsql as $$
begin
  insert into public.petsy_notifications(recipient_id, recipient_role, kind, reference_id)
  values (new.business_owner_id, 'pet-business', 'business_inquiry', new.id);
  return new;
end;
$$;

drop trigger if exists petsy_business_inquiry_notification on public.petsy_business_inquiries;
create trigger petsy_business_inquiry_notification after insert
  on public.petsy_business_inquiries for each row execute function public.petsy_notify_business_inquiry();
