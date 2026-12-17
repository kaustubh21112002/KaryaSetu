-- Migration 0025: DPDP phone storage consent records
create table if not exists public.phone_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  phone_hash text not null,
  text_version text not null,
  granted_at timestamptz not null,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, text_version)
);

alter table public.phone_consents enable row level security;

create policy "Users can view own phone consents"
  on public.phone_consents
  for select
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, update on table public.phone_consents to service_role;
