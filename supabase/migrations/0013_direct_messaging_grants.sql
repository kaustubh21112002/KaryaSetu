-- 0013_direct_messaging_grants.sql
-- Grant required table and RPC privileges for Direct Messaging to the authenticated role.
-- Row-Level Security (RLS) remains enabled and enforces workspace & conversation isolation.

grant select, insert, update, delete on table public.conversations to authenticated;
grant select, insert, update, delete on table public.conversation_members to authenticated;

grant execute on function public.is_conversation_member(uuid) to authenticated;
grant execute on function public.start_direct_conversation(uuid, uuid) to authenticated;
