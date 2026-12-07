-- 0020_security_remediation.sql
-- Fix 1: Restrict guest role from INSERT/UPDATE on projects, tasks, and pages.
-- Fix 2: Enforce channel/DM access, non-guest role, title/priority validation, and assignee membership in convert_message_to_task.

-- 1. PROJECTS: Restrict INSERT and UPDATE to owner, admin, member (SELECT/DELETE unchanged)
drop policy if exists "Workspace members can create projects" on public.projects;
create policy "Workspace members can create projects"
  on public.projects
  for insert
  to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member'])
    and created_by = auth.uid()
  );

drop policy if exists "Workspace members can update projects" on public.projects;
create policy "Workspace members can update projects"
  on public.projects
  for update
  to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']))
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']));

-- 2. TASKS: Restrict INSERT and UPDATE to owner, admin, member (SELECT/DELETE unchanged)
drop policy if exists "Workspace members can create tasks" on public.tasks;
create policy "Workspace members can create tasks"
  on public.tasks
  for insert
  to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member'])
    and created_by = auth.uid()
  );

drop policy if exists "Workspace members can update tasks" on public.tasks;
create policy "Workspace members can update tasks"
  on public.tasks
  for update
  to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']))
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']));

-- 1B. IMMUTABLE OWNERSHIP PROTECTION: Prevent changing workspace_id or created_by on projects/tasks
create or replace function public.prevent_immutable_project_task_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'workspace_id is immutable';
  end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'created_by is immutable';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_projects_immutable_fields on public.projects;
create trigger trg_projects_immutable_fields
  before update on public.projects
  for each row
  execute function public.prevent_immutable_project_task_changes();

drop trigger if exists trg_tasks_immutable_fields on public.tasks;
create trigger trg_tasks_immutable_fields
  before update on public.tasks
  for each row
  execute function public.prevent_immutable_project_task_changes();

-- 3. PAGES: Restrict INSERT and can_edit_page() to owner, admin, member (SELECT/DELETE unchanged)
drop policy if exists "Workspace members can create pages" on public.pages;
create policy "Workspace members can create pages"
  on public.pages
  for insert
  to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member'])
    and created_by = auth.uid()
    and updated_by = auth.uid()
  );

create or replace function public.can_edit_page(p_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.pages p
    where p.id = p_id
      and public.has_workspace_role(p.workspace_id, array['owner', 'admin', 'member'])
      and (
        p.is_restricted = false
        or p.created_by = auth.uid()
        or exists (
          select 1 from public.page_permissions pp
          where pp.page_id = p.id
            and pp.user_id = auth.uid()
            and pp.permission in ('edit', 'admin')
        )
      )
  );
$$;

revoke all on function public.can_edit_page(uuid) from public;
grant execute on function public.can_edit_page(uuid) to authenticated;

-- 4. CONVERSATION-TO-TASK: Enforce source message channel/DM access, non-guest role,
--    title/priority validation, and assignee workspace membership
create or replace function public.convert_message_to_task(
  p_message_id uuid,
  p_project_id uuid,
  p_title text,
  p_assignee_id uuid default null,
  p_due_date date default null,
  p_priority text default 'Medium'
)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  v_msg record;
  v_proj_ws uuid;
  v_task_id uuid;
  v_clean_title text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  v_clean_title := trim(coalesce(p_title, ''));
  if char_length(v_clean_title) = 0 then
    raise exception 'Task title cannot be empty';
  end if;

  if p_priority is null or p_priority not in ('Low', 'Medium', 'High') then
    raise exception 'Invalid task priority';
  end if;

  select id, workspace_id, channel_id, conversation_id
  into v_msg
  from public.messages
  where id = p_message_id;

  if not found then
    raise exception 'Message not found';
  end if;

  if not public.has_workspace_role(v_msg.workspace_id, array['owner', 'admin', 'member']) then
    raise exception 'Not authorized to create tasks in this workspace';
  end if;

  if v_msg.channel_id is not null and not public.can_access_channel(v_msg.channel_id) then
    raise exception 'Not authorized to access source channel';
  end if;

  if v_msg.conversation_id is not null and not public.is_conversation_member(v_msg.conversation_id) then
    raise exception 'Not authorized to access source conversation';
  end if;

  select workspace_id into v_proj_ws from public.projects where id = p_project_id;
  if v_proj_ws is null or v_proj_ws <> v_msg.workspace_id then
    raise exception 'Target project must belong to the same workspace as the message';
  end if;

  if p_assignee_id is not null and not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = v_msg.workspace_id and wm.user_id = p_assignee_id
  ) then
    raise exception 'Assignee must be a member of the workspace';
  end if;

  insert into public.tasks (workspace_id, project_id, title, priority, assignee_id, due_date, created_by)
  values (v_msg.workspace_id, p_project_id, v_clean_title, p_priority, p_assignee_id, p_due_date, auth.uid())
  returning id into v_task_id;

  insert into public.task_message_links (task_id, message_id, created_by)
  values (v_task_id, p_message_id, auth.uid())
  on conflict (task_id, message_id) do nothing;

  return v_task_id;
end;
$$;

revoke all on function public.convert_message_to_task(uuid, uuid, text, uuid, date, text) from public;
grant execute on function public.convert_message_to_task(uuid, uuid, text, uuid, date, text) to authenticated;
