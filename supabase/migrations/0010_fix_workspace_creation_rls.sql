-- 0010_fix_workspace_creation_rls.sql
-- Ensure authenticated users can create workspaces and immediately select their newly created workspace
-- while preserving strict owner_id = auth.uid() and is_workspace_member(id) isolation.

drop policy if exists "Authenticated users can create workspaces" on public.workspaces;
create policy "Authenticated users can create workspaces"
  on public.workspaces
  for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Members can view their workspaces" on public.workspaces;
create policy "Members can view their workspaces"
  on public.workspaces
  for select
  to authenticated
  using (owner_id = auth.uid() or public.is_workspace_member(id));
