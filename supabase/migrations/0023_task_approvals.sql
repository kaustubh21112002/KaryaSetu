-- 0023_task_approvals.sql
-- Workspace-scoped task approval workflow with atomic RPCs, self-approval prevention,
-- cross-workspace validation, immutable fields, and transactional audit logging.

create table if not exists public.task_approvals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  decision_comment text,
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  constraint chk_no_self_approval check (reviewer_id <> requested_by)
);

create index if not exists idx_task_approvals_ws_status on public.task_approvals (workspace_id, status);
create index if not exists idx_task_approvals_task on public.task_approvals (task_id);

alter table public.task_approvals enable row level security;

-- Authenticated users may only SELECT via RLS; writes go through SECURITY DEFINER RPCs
revoke all on table public.task_approvals from authenticated;
revoke all on table public.task_approvals from anon, public;
grant select on table public.task_approvals to authenticated;

create policy "Workspace members can view task approvals"
  on public.task_approvals
  for select
  to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member', 'guest']));

create or replace function public.request_task_approval(
  p_workspace_id uuid,
  p_task_id uuid,
  p_reviewer_id uuid
)
returns public.task_approvals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.task_approvals;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not public.has_workspace_role(p_workspace_id, array['owner', 'admin', 'member']) then
    raise exception 'Only workspace owners, admins, or members can request approvals';
  end if;

  if p_reviewer_id = v_uid then
    raise exception 'Self-approval is not permitted';
  end if;

  if not exists (
    select 1 from public.tasks t
    where t.id = p_task_id and t.workspace_id = p_workspace_id
  ) then
    raise exception 'Task not found in workspace';
  end if;

  if not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = p_reviewer_id
      and wm.role in ('owner', 'admin', 'member')
  ) then
    raise exception 'Assigned reviewer must be an authorized member of this workspace';
  end if;

  insert into public.task_approvals (workspace_id, task_id, requested_by, reviewer_id, status)
  values (p_workspace_id, p_task_id, v_uid, p_reviewer_id, 'Pending')
  returning * into v_row;

  insert into public.dpdp_audit_logs (workspace_id, actor_id, action, resource_type, resource_id)
  values (p_workspace_id, v_uid, 'approval.requested', 'task', p_task_id::text);

  return v_row;
end;
$$;

revoke all on function public.request_task_approval(uuid, uuid, uuid) from public;
grant execute on function public.request_task_approval(uuid, uuid, uuid) to authenticated;

create or replace function public.decide_task_approval(
  p_approval_id uuid,
  p_status text,
  p_comment text default null
)
returns public.task_approvals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.task_approvals;
  v_updated public.task_approvals;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_status is null or p_status not in ('Approved', 'Rejected') then
    raise exception 'Decision status must be Approved or Rejected';
  end if;

  select * into v_row
  from public.task_approvals
  where id = p_approval_id
  for update;

  if not found then
    raise exception 'Approval request not found';
  end if;

  if v_row.status <> 'Pending' then
    raise exception 'Approval has already been decided';
  end if;

  if v_row.reviewer_id <> v_uid or v_row.requested_by = v_uid then
    raise exception 'Only the assigned non-requester reviewer can decide this approval';
  end if;

  if not public.has_workspace_role(v_row.workspace_id, array['owner', 'admin', 'member']) then
    raise exception 'Reviewer is not authorized in this workspace';
  end if;

  update public.task_approvals
  set status = p_status,
      decision_comment = nullif(trim(coalesce(p_comment, '')), ''),
      decided_at = now()
  where id = p_approval_id
  returning * into v_updated;

  insert into public.dpdp_audit_logs (workspace_id, actor_id, action, resource_type, resource_id)
  values (
    v_row.workspace_id,
    v_uid,
    case when p_status = 'Approved' then 'approval.approved' else 'approval.rejected' end,
    'task',
    v_row.task_id::text
  );

  return v_updated;
end;
$$;

revoke all on function public.decide_task_approval(uuid, text, text) from public;
grant execute on function public.decide_task_approval(uuid, text, text) to authenticated;
