-- 0008_projects_tasks_grants.sql
-- Grant required table-level privileges to the authenticated role.
-- Row-Level Security (RLS) remains enabled and enforces workspace isolation.

grant select, insert, update, delete on table public.projects to authenticated;
grant select, insert, update, delete on table public.tasks to authenticated;
grant select, insert, update, delete on table public.task_message_links to authenticated;

grant execute on function public.is_workspace_member(uuid) to authenticated;
