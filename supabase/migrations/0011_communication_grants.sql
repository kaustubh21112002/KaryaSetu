-- 0011_communication_grants.sql
-- Grant required table-level privileges on communication tables to the authenticated role.
-- Row-Level Security (RLS) remains enabled and enforces workspace & channel isolation.

grant select, insert, update, delete on table public.channels to authenticated;
grant select, insert, update, delete on table public.channel_members to authenticated;
grant select, insert, update, delete on table public.messages to authenticated;

grant execute on function public.can_access_channel(uuid) to authenticated;
