-- 0028_attachment_expiry_rls.sql
-- Ensures attachments belonging to expired temporary messages are also hidden by RLS.
-- Note: pg_cron is NOT enabled; rows and storage objects remain hidden until purged.

drop policy if exists "Authorized members can view message attachments" on public.message_attachments;

create policy "Authorized members can view message attachments"
  on public.message_attachments
  for select
  to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = public.message_attachments.message_id
        and m.workspace_id = public.message_attachments.workspace_id
        and (m.expires_at is null or m.expires_at > now())
        and public.is_workspace_member(m.workspace_id)
        and (
          (m.channel_id is not null and public.can_access_channel(m.channel_id))
          or (m.conversation_id is not null and public.is_conversation_member(m.conversation_id))
        )
    )
  );
