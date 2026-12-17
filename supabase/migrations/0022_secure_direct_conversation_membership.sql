-- 0022_secure_direct_conversation_membership.sql
-- Revoke direct INSERT privilege on public.conversation_members from authenticated.
-- Authenticated users must create direct-message memberships through the
-- SECURITY DEFINER RPC (start_direct_conversation) rather than inserting rows directly.

revoke insert on table public.conversation_members from authenticated;
