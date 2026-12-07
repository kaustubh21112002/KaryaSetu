-- 0009_workspaces_grants.sql
-- Grant required table-level privileges on workspace tables to the authenticated role.
-- Row-Level Security (RLS) remains enabled and enforces strict tenant isolation.

grant select, insert, update, delete on table public.workspaces to authenticated;
grant select, insert, update, delete on table public.workspace_members to authenticated;
grant select, insert, update, delete on table public.workspace_invitations to authenticated;

grant execute on function public.has_workspace_role(uuid, text[]) to authenticated;
grant execute on function public.accept_workspace_invitation(uuid) to authenticated;
