-- 0017_fix_pages_creation_rls.sql
-- Scope pages INSERT and SELECT policies explicitly to authenticated users
-- while preserving workspace isolation and restricted-page permissions.

drop policy if exists "Workspace members can create pages" on public.pages;
create policy "Workspace members can create pages"
  on public.pages
  for insert
  to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and created_by = auth.uid()
    and updated_by = auth.uid()
  );

drop policy if exists "Authorized members can view pages" on public.pages;
create policy "Authorized members can view pages"
  on public.pages
  for select
  to authenticated
  using (
    (public.is_workspace_member(workspace_id) and created_by = auth.uid())
    or public.can_access_page(id)
  );
