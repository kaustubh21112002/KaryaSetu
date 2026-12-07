-- 0014_reactions_attachments.sql
-- Safely repeatable migration for message reactions, attachments, and private Storage RLS.

grant select, insert, delete on table public.message_reactions to authenticated;
grant select, insert, delete on table public.message_attachments to authenticated;

drop policy if exists "Users can view attachments in accessible messages" on public.message_attachments;
create policy "Users can view attachments in accessible messages"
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

drop policy if exists "Workspace members can insert attachments" on public.message_attachments;
create policy "Workspace members can insert attachments"
  on public.message_attachments
  for insert
  to authenticated
  with check (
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

insert into storage.buckets (id, name, public)
values ('chat-attachments', 'chat-attachments', false)
on conflict (id) do nothing;

drop policy if exists "Workspace members can upload chat attachments" on storage.objects;
create policy "Workspace members can upload chat attachments"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'chat-attachments'
    and name ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[^/]+$'
    and exists (
      select 1 from public.messages m
      where m.workspace_id = ((storage.foldername(name))[1])::uuid
        and m.id = ((storage.foldername(name))[2])::uuid
        and public.is_workspace_member(m.workspace_id)
        and (
          (m.channel_id is not null and public.can_access_channel(m.channel_id))
          or (m.conversation_id is not null and public.is_conversation_member(m.conversation_id))
        )
    )
  );

drop policy if exists "Workspace members can read chat attachments" on storage.objects;
create policy "Workspace members can read chat attachments"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'chat-attachments'
    and exists (
      select 1 from public.message_attachments ma
      join public.messages m on m.id = ma.message_id
      where ma.file_path = storage.objects.name
        and m.workspace_id = ma.workspace_id
        and public.is_workspace_member(m.workspace_id)
        and (
          (m.channel_id is not null and public.can_access_channel(m.channel_id))
          or (m.conversation_id is not null and public.is_conversation_member(m.conversation_id))
        )
    )
  );
