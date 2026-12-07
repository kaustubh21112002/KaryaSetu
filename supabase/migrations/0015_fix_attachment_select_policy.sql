-- 0015_fix_attachment_select_policy.sql
-- Ensure the old 0003 policy name is dropped and replaced with an unambiguously named strict SELECT policy.

drop policy if exists "Users can view attachments in accessible messages" on public.message_attachments;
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
        and public.is_workspace_member(m.workspace_id)
        and (
          (m.channel_id is not null and public.can_access_channel(m.channel_id))
          or (m.conversation_id is not null and public.is_conversation_member(m.conversation_id))
        )
    )
  );
