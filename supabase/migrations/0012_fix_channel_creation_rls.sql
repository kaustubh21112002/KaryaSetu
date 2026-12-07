-- 0012_fix_channel_creation_rls.sql
-- Scope channels INSERT and SELECT policies explicitly to authenticated users
-- and allow channel creators to immediately select their newly inserted channel.

drop policy if exists "Workspace members can create channels" on public.channels;
create policy "Workspace members can create channels"
  on public.channels
  for insert
  to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and created_by = auth.uid()
  );

drop policy if exists "Workspace members can view public or joined private channels" on public.channels;
create policy "Workspace members can view public or joined private channels"
  on public.channels
  for select
  to authenticated
  using (
    (public.is_workspace_member(workspace_id) and created_by = auth.uid())
    or public.can_access_channel(id)
  );
