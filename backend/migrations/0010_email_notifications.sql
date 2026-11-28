-- Apply after 0009_business_inquiries.sql.
-- Transactional event emails are queued here before SMTP delivery.
create table if not exists public.petsy_email_outbox (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  recipient_email text,
  template jsonb,
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  check (sent_at is not null or (recipient_email is not null and template is not null)),
  check (template is null or jsonb_typeof(template) = 'object')
);

create index if not exists petsy_email_outbox_pending_idx
  on public.petsy_email_outbox(next_attempt_at, created_at, id)
  where sent_at is null;

revoke all on public.petsy_email_outbox from public, anon, authenticated;
alter table public.petsy_email_outbox enable row level security;
