-- 0007_direct_messaging.sql
-- Direct Messaging helper RPC with strict workspace membership verification

create policy "Workspace members can join their own conversations"
  on public.conversation_members for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and public.is_workspace_member(c.workspace_id)
    )
  );

create or replace function public.start_direct_conversation(
  p_workspace_id uuid,
  p_other_user_id uuid
)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  v_conv_id uuid;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Not authorized for this workspace';
  end if;

  if not exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id and user_id = p_other_user_id
  ) then
    raise exception 'Target user is not a member of this workspace';
  end if;

  -- Reuse existing 1:1 conversation in this workspace if present
  select cm1.conversation_id into v_conv_id
  from public.conversation_members cm1
  join public.conversation_members cm2 on cm1.conversation_id = cm2.conversation_id
  join public.conversations c on c.id = cm1.conversation_id
  where c.workspace_id = p_workspace_id
    and cm1.user_id = auth.uid()
    and cm2.user_id = p_other_user_id
  limit 1;

  if v_conv_id is not null then
    return v_conv_id;
  end if;

  insert into public.conversations (workspace_id)
  values (p_workspace_id)
  returning id into v_conv_id;

  insert into public.conversation_members (conversation_id, user_id)
  values (v_conv_id, auth.uid()), (v_conv_id, p_other_user_id)
  on conflict (conversation_id, user_id) do nothing;

  return v_conv_id;
end;
$$;
