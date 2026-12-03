import type { SupabaseClient } from '@supabase/supabase-js'

export interface DirectMessageItem {
  id: string
  workspaceId: string
  conversationId: string | null
  channelId: string | null
  senderId: string
  content: string
  isEdited: boolean
  createdAt: string
}

export async function fetchConversationMessages(
  client: SupabaseClient,
  workspaceId: string,
  target: { channelId?: string; conversationId?: string }
): Promise<{ data: DirectMessageItem[]; error: string | null }> {
  if (!workspaceId) return { data: [], error: 'Workspace ID is required.' }
  if (!target.channelId && !target.conversationId) {
    return { data: [], error: 'Channel ID or Conversation ID is required.' }
  }

  let query = client
    .from('messages')
    .select('id, workspace_id, channel_id, conversation_id, sender_id, content, is_edited, created_at')
    .eq('workspace_id', workspaceId)

  if (target.channelId) {
    query = query.eq('channel_id', target.channelId)
  } else if (target.conversationId) {
    query = query.eq('conversation_id', target.conversationId)
  }

  const { data, error } = await query.order('created_at', { ascending: true })
  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((m) => ({
      id: m.id,
      workspaceId: m.workspace_id,
      channelId: m.channel_id,
      conversationId: m.conversation_id,
      senderId: m.sender_id,
      content: m.content,
      isEdited: m.is_edited,
      createdAt: m.created_at,
    })),
    error: null,
  }
}

export async function sendDirectMessage(
  client: SupabaseClient,
  input: {
    workspaceId: string
    conversationId: string
    senderId: string
    content: string
  }
): Promise<{ error: string | null }> {
  if (!input.workspaceId || !input.conversationId || !input.senderId) {
    return { error: 'Workspace, conversation, and sender authentication are required.' }
  }
  const clean = input.content.trim()
  if (!clean) {
    return { error: 'Message content cannot be empty.' }
  }

  const { error } = await client.from('messages').insert({
    workspace_id: input.workspaceId,
    conversation_id: input.conversationId,
    sender_id: input.senderId,
    content: clean,
  })

  return { error: error ? error.message : null }
}

export async function startDirectConversation(
  client: SupabaseClient,
  workspaceId: string,
  otherUserId: string
): Promise<{ conversationId: string | null; error: string | null }> {
  if (!workspaceId || !otherUserId) {
    return { conversationId: null, error: 'Workspace ID and target user ID are required.' }
  }
  const { data, error } = await client.rpc('start_direct_conversation', {
    p_workspace_id: workspaceId,
    p_other_user_id: otherUserId,
  })
  if (error) return { conversationId: null, error: error.message }
  return { conversationId: data as string, error: null }
}
