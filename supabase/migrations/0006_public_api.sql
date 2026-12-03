-- 0006_public_api.sql
-- Public API Platform: Hashed API keys and request logs with strict workspace RLS

create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  key_prefix text not null,
  key_hash text not null unique,
  scopes text[] not null default array['tasks:read']::text[],
  expires_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.api_request_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  api_key_id uuid references public.api_keys (id) on delete set null,
  endpoint text not null,
  method text not null,
  status_code integer not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_api_keys_ws on public.api_keys (workspace_id);
create index if not exists idx_api_keys_hash on public.api_keys (key_hash);
create index if not exists idx_api_logs_ws on public.api_request_logs (workspace_id, created_at desc);

alter table public.api_keys enable row level security;
alter table public.api_request_logs enable row level security;

create policy "Workspace admins and owners can view API keys"
  on public.api_keys for select
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy "Workspace admins and owners can create API keys"
  on public.api_keys for insert
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin'])
    and created_by = auth.uid()
  );

create policy "Workspace admins and owners can revoke API keys"
  on public.api_keys for update
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']))
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy "Workspace admins and owners can view API request logs"
  on public.api_request_logs for select
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']));
