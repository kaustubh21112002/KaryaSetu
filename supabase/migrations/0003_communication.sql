-- 0003_communication.sql
-- Team messaging, direct conversations, threads, reactions, and attachments with RLS

create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 1),
  description text not null default '',
  is_private boolean not null default false,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (workspace_id, name)
);

create table if not exists public.channel_members (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (channel_id, user_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  channel_id uuid references public.channels (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete cascade,
  parent_message_id uuid references public.messages (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  content text not null check (char_length(trim(content)) >= 1),
  is_edited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(channel_id, conversation_id) = 1)
);

create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (message_id, user_id, emoji)
);

create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  file_path text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_channels_ws on public.channels (workspace_id);
create index if not exists idx_messages_channel on public.messages (channel_id, created_at);
create index if not exists idx_messages_conv on public.messages (conversation_id, created_at);
create index if not exists idx_messages_parent on public.messages (parent_message_id);

-- Helper: Check if user can access a channel
create or replace function public.can_access_channel(ch_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.channels c
    where c.id = ch_id
      and public.is_workspace_member(c.workspace_id)
      and (
        c.is_private = false
        or exists (
          select 1 from public.channel_members cm
          where cm.channel_id = c.id and cm.user_id = auth.uid()
        )
      )
  );
$$;

-- Helper: Check if user is in a direct conversation
create or replace function public.is_conversation_member(conv_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = conv_id and user_id = auth.uid()
  );
$$;

-- Enable RLS
alter table public.channels enable row level security;
alter table public.channel_members enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.message_attachments enable row level security;

-- CHANNELS POLICIES
create policy "Workspace members can view public or joined private channels"
  on public.channels for select
  using (public.can_access_channel(id));

create policy "Workspace members can create channels"
  on public.channels for insert
  with check (public.is_workspace_member(workspace_id) and created_by = auth.uid());

-- CHANNEL MEMBERS POLICIES
create policy "Channel members can view membership"
  on public.channel_members for select
  using (public.can_access_channel(channel_id));

create policy "Users can join public channels"
  on public.channel_members for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.channels c
      where c.id = channel_id and c.is_private = false and public.is_workspace_member(c.workspace_id)
    )
  );

-- CONVERSATIONS POLICIES
create policy "Conversation members can view conversations"
  on public.conversations for select
  using (public.is_conversation_member(id));

create policy "Workspace members can start conversations"
  on public.conversations for insert
  with check (public.is_workspace_member(workspace_id));

create policy "Conversation members can view participants"
  on public.conversation_members for select
  using (public.is_conversation_member(conversation_id));

-- MESSAGES POLICIES
create policy "Authorized users can read messages"
  on public.messages for select
  using (
    (channel_id is not null and public.can_access_channel(channel_id))
    or (conversation_id is not null and public.is_conversation_member(conversation_id))
  );

create policy "Authorized users can send messages"
  on public.messages for insert
  with check (
    sender_id = auth.uid()
    and (
      (channel_id is not null and public.can_access_channel(channel_id))
      or (conversation_id is not null and public.is_conversation_member(conversation_id))
    )
  );

create policy "Users can edit only their own messages"
  on public.messages for update
  using (sender_id = auth.uid())
  with check (sender_id = auth.uid());

create policy "Users can delete only their own messages"
  on public.messages for delete
  using (sender_id = auth.uid());

-- REACTIONS & ATTACHMENTS POLICIES
create policy "Users can view reactions on accessible messages"
  on public.message_reactions for select
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_id
        and (
          (m.channel_id is not null and public.can_access_channel(m.channel_id))
          or (m.conversation_id is not null and public.is_conversation_member(m.conversation_id))
        )
    )
  );

create policy "Users can add reactions"
  on public.message_reactions for insert
  with check (user_id = auth.uid());

create policy "Users can remove own reactions"
  on public.message_reactions for delete
  using (user_id = auth.uid());

create policy "Users can view attachments in accessible messages"
  on public.message_attachments for select
  using (public.is_workspace_member(workspace_id));

-- Enable Realtime for messages and reactions
alter publication supabase_realtime add table public.messages, public.message_reactions;
