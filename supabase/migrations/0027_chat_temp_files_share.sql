-- 0027_chat_temp_files_share.sql
-- Adds temporary message metadata, message forwarding reference, tasks.source_text,
-- hides expired messages via RLS, and locks immutable message columns on update.
-- Note: pg_cron is NOT enabled. Expired messages are HIDDEN by RLS, not deleted or erased.
-- public.mark_expired_messages_hidden() is unscheduled and only reports the count.
-- storage.buckets is not modified here (chat-attachments is already configured).

-- a. messages columns
alter table public.messages
  add column if not exists expires_at timestamptz null,
  add column if not exists is_temporary boolean not null default false,
  add column if not exists forwarded_from uuid null references public.messages (id) on delete set null;

create index if not exists idx_messages_expires_at
  on public.messages (expires_at)
  where expires_at is not null;

-- b. tasks column for copying temporary message text at conversion time
alter table public.tasks
  add column if not exists source_text text null;

-- c. replace messages select policy to exclude expired rows while keeping membership checks
drop policy if exists "Authorized users can view messages" on public.messages;
create policy "Authorized users can view messages"
  on public.messages for select
  using (
    (expires_at is null or expires_at > now())
    and (
      (channel_id is not null and public.can_access_channel(channel_id))
      or (conversation_id is not null and public.is_conversation_member(conversation_id))
    )
  );

-- d. trigger restricting message updates to content and is_edited only (runs for all callers)
create or replace function public.enforce_message_immutable_fields()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.expires_at is distinct from old.expires_at
    or new.is_temporary is distinct from old.is_temporary
    or new.forwarded_from is distinct from old.forwarded_from
    or new.channel_id is distinct from old.channel_id
    or new.conversation_id is distinct from old.conversation_id
    or new.workspace_id is distinct from old.workspace_id
    or new.sender_id is distinct from old.sender_id
    or new.created_at is distinct from old.created_at
  then
    raise exception 'Only content and is_edited may be updated on a message.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_messages_immutable_fields on public.messages;
create trigger trg_messages_immutable_fields
  before update on public.messages
  for each row
  execute function public.enforce_message_immutable_fields();

-- e. unscheduled helper that only reports the count of expired temporary messages
create or replace function public.mark_expired_messages_hidden()
returns bigint
language plpgsql
security definer set search_path = ''
as $$
declare
  hidden_count bigint;
begin
  select count(*) into hidden_count
  from public.messages
  where is_temporary = true
    and expires_at is not null
    and expires_at <= now();
  return hidden_count;
end;
$$;
