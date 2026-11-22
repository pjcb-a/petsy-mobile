-- Apply after 0008_booking_revisions.sql.
-- Inquiry messages and sender contact details are private to the sender and business owner.
create table if not exists public.petsy_business_inquiries (
  id uuid primary key default gen_random_uuid(),
  business_owner_id uuid not null references public.petsy_businesses(account_id) on delete cascade,
  sender_id uuid not null references public.petsy_owner_profiles(account_id) on delete cascade,
  service_id text not null,
  service_name text not null,
  message text not null check (char_length(message) between 10 and 1000),
  created_at timestamptz not null default now(),
  check (business_owner_id <> sender_id)
);

create index if not exists petsy_business_inquiries_business_created_idx
  on public.petsy_business_inquiries(business_owner_id, created_at desc);
create index if not exists petsy_business_inquiries_sender_created_idx
  on public.petsy_business_inquiries(sender_id, created_at desc);

revoke all on public.petsy_business_inquiries from public, anon, authenticated;
alter table public.petsy_business_inquiries enable row level security;
