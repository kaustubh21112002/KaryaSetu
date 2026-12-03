-- 0005_projects_tasks_links.sql
-- Projects, Tasks, and Conversation-to-Task Conversion (task_message_links) with RLS

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  description text not null default '',
  status text not null default 'On Track' check (status in ('On Track', 'At Risk', 'Completed')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  due_date date,
  lead_id uuid references auth.users (id) on delete set null,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 1),
  status text not null default 'Todo' check (status in ('Todo', 'In Progress', 'Review', 'Done')),
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High')),
  assignee_id uuid references auth.users (id) on delete set null,
  due_date date,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.task_message_links (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  message_id uuid not null references public.messages (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (task_id, message_id)
);

-- Indexes
create index if not exists idx_projects_ws on public.projects (workspace_id);
create index if not exists idx_tasks_ws on public.tasks (workspace_id);
create index if not exists idx_tasks_project on public.tasks (project_id);
create index if not exists idx_task_message_links_msg on public.task_message_links (message_id);

-- Enable RLS
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.task_message_links enable row level security;

-- PROJECTS POLICIES
create policy "Workspace members can view projects"
  on public.projects for select
  using (public.is_workspace_member(workspace_id));

create policy "Workspace members can create projects"
  on public.projects for insert
  with check (public.is_workspace_member(workspace_id) and created_by = auth.uid());

create policy "Workspace members can update projects"
  on public.projects for update
  using (public.is_workspace_member(workspace_id));

-- TASKS POLICIES
create policy "Workspace members can view tasks"
  on public.tasks for select
  using (public.is_workspace_member(workspace_id));

create policy "Workspace members can create tasks"
  on public.tasks for insert
  with check (public.is_workspace_member(workspace_id) and created_by = auth.uid());

create policy "Workspace members can update tasks"
  on public.tasks for update
  using (public.is_workspace_member(workspace_id));

-- TASK MESSAGE LINKS POLICIES
create policy "Workspace members can view task-message links"
  on public.task_message_links for select
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_id and public.is_workspace_member(t.workspace_id)
    )
  );

create policy "Workspace members can create task-message links"
  on public.task_message_links for insert
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from public.tasks t
      join public.messages m on m.id = message_id
      where t.id = task_id
        and t.workspace_id = m.workspace_id
        and public.is_workspace_member(t.workspace_id)
    )
  );

-- Atomic RPC for Conversation-to-Task Conversion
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
  v_msg_ws uuid;
  v_proj_ws uuid;
  v_task_id uuid;
begin
  select workspace_id into v_msg_ws from public.messages where id = p_message_id;
  if v_msg_ws is null then
    raise exception 'Message not found';
  end if;

  if not public.is_workspace_member(v_msg_ws) then
    raise exception 'Not authorized for this workspace';
  end if;

  select workspace_id into v_proj_ws from public.projects where id = p_project_id;
  if v_proj_ws is null or v_proj_ws <> v_msg_ws then
    raise exception 'Target project must belong to the same workspace as the message';
  end if;

  insert into public.tasks (workspace_id, project_id, title, priority, assignee_id, due_date, created_by)
  values (v_msg_ws, p_project_id, trim(p_title), p_priority, p_assignee_id, p_due_date, auth.uid())
  returning id into v_task_id;

  insert into public.task_message_links (task_id, message_id, created_by)
  values (v_task_id, p_message_id, auth.uid())
  on conflict (task_id, message_id) do nothing;

  return v_task_id;
end;
$$;
