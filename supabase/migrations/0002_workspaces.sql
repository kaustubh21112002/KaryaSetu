-- 0002_workspaces.sql
-- Multi-tenant workspace management with strict Row-Level Security (RLS)

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2),
  slug text not null unique,
  owner_id uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member', 'guest')),
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create table if not exists public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'member', 'guest')),
  invited_by uuid not null references auth.users (id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

-- Indexes for fast tenant lookups
create index if not exists idx_workspace_members_user on public.workspace_members (user_id);
create index if not exists idx_workspace_members_ws on public.workspace_members (workspace_id);
create index if not exists idx_workspace_invitations_email on public.workspace_invitations (lower(email));
create index if not exists idx_workspace_invitations_token on public.workspace_invitations (token);

-- Helper functions (SECURITY DEFINER to avoid recursive RLS)
create or replace function public.is_workspace_member(ws_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = ws_id and user_id = auth.uid()
  );
$$;

create or replace function public.has_workspace_role(ws_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = ws_id
      and user_id = auth.uid()
      and role = any(allowed_roles)
  );
$$;

-- Enable RLS on all workspace tables
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invitations enable row level security;

-- WORKSPACES POLICIES
create policy "Members can view their workspaces"
  on public.workspaces for select
  using (public.is_workspace_member(id));

create policy "Authenticated users can create workspaces"
  on public.workspaces for insert
  with check (auth.uid() = owner_id);

create policy "Owners and admins can update workspace details"
  on public.workspaces for update
  using (public.has_workspace_role(id, array['owner', 'admin']))
  with check (public.has_workspace_role(id, array['owner', 'admin']));

create policy "Only owners can delete workspaces"
  on public.workspaces for delete
  using (public.has_workspace_role(id, array['owner']));

-- WORKSPACE MEMBERS POLICIES
create policy "Members can view colleagues in same workspace"
  on public.workspace_members for select
  using (public.is_workspace_member(workspace_id));

create policy "Owners and admins can update member roles (no self-escalation)"
  on public.workspace_members for update
  using (
    public.has_workspace_role(workspace_id, array['owner', 'admin'])
    and user_id <> auth.uid()
    and role <> 'owner'
  )
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin'])
    and role in ('admin', 'member', 'guest')
  );

create policy "Owners and admins can remove non-owner members"
  on public.workspace_members for delete
  using (
    (public.has_workspace_role(workspace_id, array['owner', 'admin']) and role <> 'owner')
    or (user_id = auth.uid() and role <> 'owner')
  );

-- WORKSPACE INVITATIONS POLICIES
create policy "Owners, admins, or invitee can view invitations"
  on public.workspace_invitations for select
  using (
    public.has_workspace_role(workspace_id, array['owner', 'admin'])
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

create policy "Owners and admins can create invitations"
  on public.workspace_invitations for insert
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin'])
    and invited_by = auth.uid()
  );

create policy "Owners and admins can revoke invitations"
  on public.workspace_invitations for update
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']));

-- Trigger: Automatically add workspace creator as 'owner'
create or replace function public.handle_new_workspace()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (workspace_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_workspace_created on public.workspaces;
create trigger on_workspace_created
  after insert on public.workspaces
  for each row
  execute function public.handle_new_workspace();

-- RPC: Securely accept an invitation
create or replace function public.accept_workspace_invitation(invite_token uuid)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  inv record;
  caller_email text;
begin
  caller_email := lower(coalesce(auth.jwt() ->> 'email', ''));

  select * into inv
  from public.workspace_invitations
  where token = invite_token
    and status = 'pending'
    and expires_at > now();

  if not found then
    raise exception 'Invitation is invalid or expired';
  end if;

  if lower(inv.email) <> caller_email then
    raise exception 'This invitation was issued for a different email address';
  end if;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (inv.workspace_id, auth.uid(), inv.role)
  on conflict (workspace_id, user_id) do nothing;

  update public.workspace_invitations
  set status = 'accepted'
  where id = inv.id;

  return inv.workspace_id;
end;
$$;
