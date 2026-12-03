-- 0004_knowledge.sql
-- Workspace-scoped Knowledge Management with nested pages, version history, comments, and explicit permissions

create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  parent_id uuid references public.pages (id) on delete set null,
  collection text not null default 'General',
  title text not null default 'Untitled Page',
  content text not null default '',
  is_restricted boolean not null default false,
  created_by uuid not null references auth.users (id) on delete cascade,
  updated_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.page_versions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null,
  content text not null,
  saved_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.page_comments (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  content text not null check (char_length(trim(content)) >= 1),
  created_at timestamptz not null default now()
);

create table if not exists public.page_permissions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  permission text not null check (permission in ('view', 'edit', 'admin')),
  created_at timestamptz not null default now(),
  unique (page_id, user_id)
);

-- Indexes
create index if not exists idx_pages_ws on public.pages (workspace_id);
create index if not exists idx_pages_parent on public.pages (parent_id);
create index if not exists idx_page_versions_page on public.page_versions (page_id, created_at desc);
create index if not exists idx_page_comments_page on public.page_comments (page_id, created_at asc);

-- Helper: Check if user can view a page
create or replace function public.can_access_page(p_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.pages p
    where p.id = p_id
      and public.is_workspace_member(p.workspace_id)
      and (
        p.is_restricted = false
        or p.created_by = auth.uid()
        or exists (
          select 1 from public.page_permissions pp
          where pp.page_id = p.id and pp.user_id = auth.uid()
        )
      )
  );
$$;

-- Helper: Check if user can edit a page
create or replace function public.can_edit_page(p_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.pages p
    where p.id = p_id
      and public.is_workspace_member(p.workspace_id)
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

-- Enable RLS
alter table public.pages enable row level security;
alter table public.page_versions enable row level security;
alter table public.page_comments enable row level security;
alter table public.page_permissions enable row level security;

-- PAGES POLICIES
create policy "Authorized members can view pages"
  on public.pages for select
  using (public.can_access_page(id));

create policy "Workspace members can create pages"
  on public.pages for insert
  with check (
    public.is_workspace_member(workspace_id)
    and created_by = auth.uid()
    and updated_by = auth.uid()
  );

create policy "Authorized editors can update pages"
  on public.pages for update
  using (public.can_edit_page(id))
  with check (public.can_edit_page(id));

create policy "Creator or workspace admin/owner can delete pages"
  on public.pages for delete
  using (
    created_by = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

-- PAGE VERSIONS POLICIES
create policy "Authorized viewers can read page versions"
  on public.page_versions for select
  using (public.can_access_page(page_id));

create policy "Authorized editors can save page versions"
  on public.page_versions for insert
  with check (public.can_edit_page(page_id) and saved_by = auth.uid());

-- PAGE COMMENTS POLICIES
create policy "Authorized viewers can read comments"
  on public.page_comments for select
  using (public.can_access_page(page_id));

create policy "Authorized viewers can add comments"
  on public.page_comments for insert
  with check (public.can_access_page(page_id) and author_id = auth.uid());

-- PAGE PERMISSIONS POLICIES
create policy "Page creator or workspace admin can manage permissions"
  on public.page_permissions for all
  using (
    exists (
      select 1 from public.pages p
      where p.id = page_id
        and (p.created_by = auth.uid() or public.has_workspace_role(p.workspace_id, array['owner', 'admin']))
    )
  );
