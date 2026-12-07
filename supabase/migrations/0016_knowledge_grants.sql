-- 0016_knowledge_grants.sql
-- Grant required table and function privileges for Knowledge Management to the authenticated role.
-- Row-Level Security (RLS) remains enabled and enforces workspace & page-level isolation.

grant select, insert, update, delete on table public.pages to authenticated;
grant select, insert on table public.page_versions to authenticated;
grant select, insert on table public.page_comments to authenticated;
grant select, insert, update, delete on table public.page_permissions to authenticated;

grant execute on function public.can_access_page(uuid) to authenticated;
grant execute on function public.can_edit_page(uuid) to authenticated;
