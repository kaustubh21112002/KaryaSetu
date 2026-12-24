-- 0026_profiles_workspace_read.sql
-- Allows workspace members to read teammate display profiles (id, full_name, avatar_url, created_at, updated_at).
-- Hides email (and role) from direct table selects by revoking select (email) from authenticated.
-- Own email is exposed only via public.get_own_email() for the signed-in caller.
-- Nothing is granted to anon.

create policy "Workspace members can view teammate profiles"
  on public.profiles
  for select
  using (
    auth.uid() = id
    or exists (
      select 1
      from public.workspace_members a
      join public.workspace_members b on a.workspace_id = b.workspace_id
      where a.user_id = auth.uid()
        and b.user_id = public.profiles.id
    )
  );

revoke select on public.profiles from authenticated;
grant select (id, full_name, avatar_url, created_at, updated_at) on public.profiles to authenticated;

create or replace function public.get_own_email()
returns text
language sql
stable
security definer set search_path = ''
as $$
  select auth.email();
$$;

grant execute on function public.get_own_email() to authenticated;
