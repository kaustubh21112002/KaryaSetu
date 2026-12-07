-- 0021_dpdp_compliance.sql
-- Workspace-scoped DPDP Act (2023) / Rules (2025) consent & audit persistence

create table if not exists public.dpdp_consent_records (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('workspace_operations', 'rag_indexing', 'audit_logging')),
  notice_version text not null,
  data_residency text not null default 'IN' check (data_residency = 'IN'),
  status text not null default 'granted' check (status in ('granted', 'withdrawn', 'erasure_requested')),
  consented_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.dpdp_consent_records enable row level security;

create policy "dpdp_consent_select_own_workspace"
  on public.dpdp_consent_records
  for select
  to authenticated
  using (
    user_id = auth.uid()
    and public.has_workspace_role(workspace_id, array['owner', 'admin', 'member', 'guest'])
  );

create policy "dpdp_consent_insert_own_workspace"
  on public.dpdp_consent_records
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and public.has_workspace_role(workspace_id, array['owner', 'admin', 'member', 'guest'])
  );

create policy "dpdp_consent_update_own_workspace"
  on public.dpdp_consent_records
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create table if not exists public.dpdp_audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  resource_type text not null check (resource_type in ('page', 'task', 'project', 'message', 'rag_query', 'erasure_request')),
  resource_id text,
  occurred_at timestamptz not null default now()
);

alter table public.dpdp_audit_logs enable row level security;

create policy "dpdp_audit_select_admins"
  on public.dpdp_audit_logs
  for select
  to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy "dpdp_audit_insert_members"
  on public.dpdp_audit_logs
  for insert
  to authenticated
  with check (
    actor_id = auth.uid()
    and public.has_workspace_role(workspace_id, array['owner', 'admin', 'member', 'guest'])
  );
