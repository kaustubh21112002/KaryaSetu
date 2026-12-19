import type { SupabaseClient } from '@supabase/supabase-js'
import { isValidUuid } from '@/features/projects/projectTaskService'

export interface WorkspaceChannel {
  id: string
  workspaceId: string
  name: string
  description: string
  isPrivate: boolean
}

export interface DirectConversationSummary {
  id: string
  workspaceId: string
  otherUserId: string
}

export interface DirectMessageItem {
  id: string
  workspaceId: string
  conversationId: string | null
  channelId: string | null
  parentMessageId: string | null
  senderId: string
  content: string
  isEdited: boolean
  createdAt: string
  attachments?: MessageAttachmentItem[]
  linkedTaskIds?: string[]
}

export async function fetchWorkspaceChannels(
  client: SupabaseClient,
  workspaceId: string
): Promise<{ data: WorkspaceChannel[]; error: string | null }> {
  if (!workspaceId) return { data: [], error: 'Workspace ID is required.' }
  if (!isValidUuid(workspaceId)) return { data: [], error: 'Invalid workspace ID.' }

  const { data, error } = await client
    .from('channels')
    .select('id, workspace_id, name, description, is_private')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: true })

  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((c) => ({
      id: c.id,
      workspaceId: c.workspace_id,
      name: c.name,
      description: c.description ?? '',
      isPrivate: Boolean(c.is_private),
    })),
    error: null,
  }
}

export async function createWorkspaceChannel(
  client: SupabaseClient,
  input: {
    workspaceId: string
    userId: string
    name: string
    description?: string
  }
): Promise<{ data: WorkspaceChannel | null; error: string | null }> {
  if (!input.workspaceId || !input.userId) {
    return { data: null, error: 'Workspace and user authentication are required.' }
  }
  if (!isValidUuid(input.workspaceId)) {
    return { data: null, error: 'Invalid workspace ID.' }
  }
  const cleanName = input.name.trim().toLowerCase().replace(/\s+/g, '-')
  if (cleanName.length < 1) {
    return { data: null, error: 'Channel name is required.' }
  }

  const { data, error } = await client
    .from('channels')
    .insert({
      workspace_id: input.workspaceId,
      name: cleanName,
      description: (input.description ?? '').trim(),
      is_private: false,
      created_by: input.userId,
    })
    .select('id, workspace_id, name, description, is_private')
    .single()

  if (error || !data) return { data: null, error: error?.message ?? 'Failed to create channel.' }

  return {
    data: {
      id: data.id,
      workspaceId: data.workspace_id,
      name: data.name,
      description: data.description ?? '',
      isPrivate: Boolean(data.is_private),
    },
    error: null,
  }
}

export async function sendChannelMessage(
  client: SupabaseClient,
  input: {
    workspaceId: string
    channelId: string
    senderId: string
    content: string
  }
): Promise<{ data: DirectMessageItem | null; error: string | null }> {
  if (!input.workspaceId || !input.channelId || !input.senderId) {
    return { data: null, error: 'Workspace, channel, and sender authentication are required.' }
  }
  if (!isValidUuid(input.workspaceId)) {
    return { data: null, error: 'Invalid workspace ID.' }
  }
  const clean = input.content.trim()
  if (!clean) {
    return { data: null, error: 'Message content cannot be empty.' }
  }

  const { data, error } = await client
    .from('messages')
    .insert({
      workspace_id: input.workspaceId,
      channel_id: input.channelId,
      sender_id: input.senderId,
      content: clean,
    })
    .select('id, workspace_id, channel_id, conversation_id, parent_message_id, sender_id, content, is_edited, created_at')
    .single()

  if (error || !data) return { data: null, error: error?.message ?? 'Failed to send message.' }

  return {
    data: {
      id: data.id,
      workspaceId: data.workspace_id,
      channelId: data.channel_id,
      conversationId: data.conversation_id,
      parentMessageId: data.parent_message_id ?? null,
      senderId: data.sender_id,
      content: data.content,
      isEdited: data.is_edited,
      createdAt: data.created_at,
    },
    error: null,
  }
}

export async function sendThreadReply(
  client: SupabaseClient,
  input: {
    workspaceId: string
    channelId?: string | null
    conversationId?: string | null
    parentMessageId: string
    senderId: string
    content: string
  }
): Promise<{ data: DirectMessageItem | null; error: string | null }> {
  if (!input.workspaceId || !input.parentMessageId || !input.senderId) {
    return { data: null, error: 'Workspace, parent message, and sender authentication are required.' }
  }
  if (!isValidUuid(input.workspaceId)) {
    return { data: null, error: 'Invalid workspace ID.' }
  }
  if (!input.channelId && !input.conversationId) {
    return { data: null, error: 'Channel ID or Conversation ID is required.' }
  }
  const clean = input.content.trim()
  if (!clean) {
    return { data: null, error: 'Reply content cannot be empty.' }
  }

  const { data, error } = await client
    .from('messages')
    .insert({
      workspace_id: input.workspaceId,
      channel_id: input.channelId ?? null,
      conversation_id: input.conversationId ?? null,
      parent_message_id: input.parentMessageId,
      sender_id: input.senderId,
      content: clean,
    })
    .select('id, workspace_id, channel_id, conversation_id, parent_message_id, sender_id, content, is_edited, created_at')
    .single()

  if (error || !data) return { data: null, error: error?.message ?? 'Failed to send reply.' }

  return {
    data: {
      id: data.id,
      workspaceId: data.workspace_id,
      channelId: data.channel_id,
      conversationId: data.conversation_id,
      parentMessageId: data.parent_message_id ?? null,
      senderId: data.sender_id,
      content: data.content,
      isEdited: data.is_edited,
      createdAt: data.created_at,
    },
    error: null,
  }
}

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024 // 10 MB

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
  'text/plain',
  'text/csv',
] as const

export interface MessageAttachmentItem {
  id: string
  messageId: string
  workspaceId: string
  filePath: string
  fileName: string
  mimeType: string
  sizeBytes: number
}

export function validateAttachmentFile(file: { name: string; type: string; size: number }): string | null {
  if (file.size <= 0) return 'File cannot be empty.'
  if (file.size > MAX_ATTACHMENT_BYTES) return 'File size must be 10 MB or less.'
  if (!(ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
    return 'Unsupported file type. Allowed: PDF, DOCX, XLSX, PNG, JPG, TXT, CSV.'
  }
  return null
}

export async function toggleMessageReaction(
  client: SupabaseClient,
  input: { messageId: string; userId: string; emoji: string; hasReacted: boolean }
): Promise<{ error: string | null }> {
  if (!input.messageId || !input.userId || !input.emoji) {
    return { error: 'Message ID, user ID, and emoji are required.' }
  }
  if (input.hasReacted) {
    const { error } = await client
      .from('message_reactions')
      .delete()
      .eq('message_id', input.messageId)
      .eq('user_id', input.userId)
      .eq('emoji', input.emoji)
    return { error: error ? error.message : null }
  }
  const { error } = await client.from('message_reactions').insert({
    message_id: input.messageId,
    user_id: input.userId,
    emoji: input.emoji,
  })
  return { error: error ? error.message : null }
}

export async function uploadMessageAttachment(
  client: SupabaseClient,
  input: { workspaceId: string; messageId: string; file: File }
): Promise<{ data: MessageAttachmentItem | null; error: string | null }> {
  if (!isValidUuid(input.workspaceId)) return { data: null, error: 'Invalid workspace ID.' }
  const validationErr = validateAttachmentFile(input.file)
  if (validationErr) return { data: null, error: validationErr }

  const safeName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const filePath = `${input.workspaceId}/${input.messageId}/${Date.now()}_${safeName}`

  const { error: uploadErr } = await client.storage
    .from('chat-attachments')
    .upload(filePath, input.file, { contentType: input.file.type, upsert: false })

  if (uploadErr) return { data: null, error: uploadErr.message }

  const { data, error: dbErr } = await client
    .from('message_attachments')
    .insert({
      message_id: input.messageId,
      workspace_id: input.workspaceId,
      file_path: filePath,
      file_name: input.file.name,
      mime_type: input.file.type,
      size_bytes: input.file.size,
    })
    .select('id, message_id, workspace_id, file_path, file_name, mime_type, size_bytes')
    .single()

  if (dbErr || !data) return { data: null, error: dbErr?.message ?? 'Failed to save attachment.' }

  return {
    data: {
      id: data.id,
      messageId: data.message_id,
      workspaceId: data.workspace_id,
      filePath: data.file_path,
      fileName: data.file_name,
      mimeType: data.mime_type,
      sizeBytes: data.size_bytes,
    },
    error: null,
  }
}

export async function getAttachmentSignedUrl(
  client: SupabaseClient,
  filePath: string
): Promise<{ url: string | null; error: string | null }> {
  if (!filePath) return { url: null, error: 'File path is required.' }

  // Verify authorization via message_attachments RLS before issuing signed URL
  const { data: att, error: authErr } = await client
    .from('message_attachments')
    .select('id')
    .eq('file_path', filePath)
    .maybeSingle()

  if (authErr) return { url: null, error: authErr.message }
  if (!att) return { url: null, error: 'Not authorized to access this attachment.' }

  const { data, error } = await client.storage
    .from('chat-attachments')
    .createSignedUrl(filePath, 60)
  if (error || !data?.signedUrl) {
    return { url: null, error: error?.message ?? 'Failed to generate download link.' }
  }
  return { url: data.signedUrl, error: null }
}

export async function updateOwnMessage(
  client: SupabaseClient,
  input: { messageId: string; senderId: string; content: string }
): Promise<{ error: string | null }> {
  if (!input.messageId || !input.senderId) {
    return { error: 'Message ID and sender authentication are required.' }
  }
  const clean = input.content.trim()
  if (!clean) {
    return { error: 'Message content cannot be empty.' }
  }

  const { error } = await client
    .from('messages')
    .update({ content: clean, is_edited: true, updated_at: new Date().toISOString() })
    .eq('id', input.messageId)
    .eq('sender_id', input.senderId)

  return { error: error ? error.message : null }
}

export async function deleteOwnMessage(
  client: SupabaseClient,
  input: { messageId: string; senderId: string; attachmentPaths?: string[] }
): Promise<{ error: string | null }> {
  if (!input.messageId || !input.senderId) {
    return { error: 'Message ID and sender authentication are required.' }
  }

  if (input.attachmentPaths && input.attachmentPaths.length > 0) {
    await client.storage.from('chat-attachments').remove(input.attachmentPaths)
  }

  const { error } = await client
    .from('messages')
    .delete()
    .eq('id', input.messageId)
    .eq('sender_id', input.senderId)

  return { error: error ? error.message : null }
}

export async function fetchMessageLocation(
  client: SupabaseClient,
  workspaceId: string,
  messageId: string
): Promise<{
  data: { id: string; channelId: string | null; conversationId: string | null; parentMessageId: string | null } | null
  error: string | null
}> {
  if (!workspaceId || !messageId) {
    return { data: null, error: 'Workspace ID and Message ID are required.' }
  }
  if (!isValidUuid(workspaceId) || !isValidUuid(messageId)) {
    return { data: null, error: 'Invalid workspace or message ID.' }
  }

  const { data, error } = await client
    .from('messages')
    .select('id, channel_id, conversation_id, parent_message_id')
    .eq('id', messageId)
    .eq('workspace_id', workspaceId)
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  if (!data) return { data: null, error: 'Source message not found or inaccessible.' }

  return {
    data: {
      id: data.id,
      channelId: data.channel_id ?? null,
      conversationId: data.conversation_id ?? null,
      parentMessageId: data.parent_message_id ?? null,
    },
    error: null,
  }
}


export type RealtimeConnectionStatus = 'idle' | 'connected' | 'reconnecting'

export function subscribeToConversationRealtime(
  client: SupabaseClient,
  options: {
    workspaceId: string
    channelId?: string
    conversationId?: string
    onMessageInsert: (msg: DirectMessageItem) => void
    onMessageUpdate: (msg: { id: string; content: string; isEdited: boolean }) => void
    onMessageDelete: (messageId: string) => void
    onReactionChange: () => void
    onStatusChange?: (status: RealtimeConnectionStatus) => void
  }
): () => void {
  const targetKey = options.channelId
    ? `ch:${options.channelId}`
    : `dm:${options.conversationId ?? 'none'}`
  const filter = options.channelId
    ? `channel_id=eq.${options.channelId}`
    : `conversation_id=eq.${options.conversationId}`

  const channel = client
    .channel(`karyasetu:${options.workspaceId}:${targetKey}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter },
      (payload) => {
        const row = payload.new as Record<string, unknown>
        if (row.workspace_id !== options.workspaceId) return
        options.onMessageInsert({
          id: row.id as string,
          workspaceId: row.workspace_id as string,
          channelId: (row.channel_id as string | null) ?? null,
          conversationId: (row.conversation_id as string | null) ?? null,
          parentMessageId: (row.parent_message_id as string | null) ?? null,
          senderId: row.sender_id as string,
          content: row.content as string,
          isEdited: Boolean(row.is_edited),
          createdAt: row.created_at as string,
        })
      }
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'messages', filter },
      (payload) => {
        const row = payload.new as Record<string, unknown>
        if (row.workspace_id !== options.workspaceId) return
        options.onMessageUpdate({
          id: row.id as string,
          content: row.content as string,
          isEdited: Boolean(row.is_edited),
        })
      }
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'messages', filter },
      (payload) => {
        const oldRow = payload.old as Record<string, unknown>
        if (oldRow?.id) options.onMessageDelete(oldRow.id as string)
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'message_reactions' },
      () => {
        options.onReactionChange()
      }
    )
    .subscribe((status) => {
      if (!options.onStatusChange) return
      if (status === 'SUBSCRIBED') options.onStatusChange('connected')
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        options.onStatusChange('reconnecting')
      }
    })

  return () => {
    client.removeChannel(channel)
  }
}

export async function fetchWorkspaceDirectConversations(
  client: SupabaseClient,
  workspaceId: string,
  currentUserId: string
): Promise<{ data: DirectConversationSummary[]; error: string | null }> {
  if (!workspaceId || !currentUserId) {
    return { data: [], error: 'Workspace ID and user authentication are required.' }
  }
  if (!isValidUuid(workspaceId)) {
    return { data: [], error: 'Invalid workspace ID.' }
  }

  const { data, error } = await client
    .from('conversations')
    .select('id, workspace_id, conversation_members ( user_id )')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }

  const mapped: DirectConversationSummary[] = (data ?? []).map((row: Record<string, unknown>) => {
    const participants = (row.conversation_members as { user_id: string }[] | null) ?? []
    const other = participants.find((p) => p.user_id !== currentUserId)
    return {
      id: row.id as string,
      workspaceId: row.workspace_id as string,
      otherUserId: other?.user_id ?? currentUserId,
    }
  })

  return { data: mapped, error: null }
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
    .select('id, workspace_id, channel_id, conversation_id, parent_message_id, sender_id, content, is_edited, created_at, message_attachments ( id, message_id, workspace_id, file_path, file_name, mime_type, size_bytes ), task_message_links ( task_id )')
    .eq('workspace_id', workspaceId)

  if (target.channelId) {
    query = query.eq('channel_id', target.channelId)
  } else if (target.conversationId) {
    query = query.eq('conversation_id', target.conversationId)
  }

  const { data, error } = await query.order('created_at', { ascending: true })
  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((m: Record<string, unknown>) => {
      const rawAtts = (m.message_attachments as Array<Record<string, unknown>> | null) ?? []
      const rawLinks = (m.task_message_links as Array<{ task_id?: string }> | null) ?? []
      const linkedTaskIds = Array.from(
        new Set(rawLinks.map((l) => l.task_id).filter((id): id is string => Boolean(id)))
      )
      return {
        id: m.id as string,
        workspaceId: m.workspace_id as string,
        channelId: m.channel_id as string | null,
        conversationId: m.conversation_id as string | null,
        parentMessageId: (m.parent_message_id as string | null) ?? null,
        senderId: m.sender_id as string,
        content: m.content as string,
        isEdited: Boolean(m.is_edited),
        createdAt: m.created_at as string,
        linkedTaskIds,
        attachments: rawAtts.map((a) => ({
          id: a.id as string,
          messageId: a.message_id as string,
          workspaceId: a.workspace_id as string,
          filePath: a.file_path as string,
          fileName: a.file_name as string,
          mimeType: a.mime_type as string,
          sizeBytes: a.size_bytes as number,
        })),
      }
    }),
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

export const ALLOWED_EXPIRY_HOURS = [1, 24, 168] as const
export type ExpiryHours = (typeof ALLOWED_EXPIRY_HOURS)[number]

export async function sendTemporaryMessage(
  client: SupabaseClient,
  input: {
    workspaceId: string
    senderId: string
    channelId?: string
    conversationId?: string
    content: string
    expiresInHours: number
  }
): Promise<{ data: DirectMessageItem | null; error: string | null }> {
  if (!(ALLOWED_EXPIRY_HOURS as readonly number[]).includes(input.expiresInHours)) {
    return { data: null, error: 'Expiry must be 1, 24, or 168 hours.' }
  }
  const clean = input.content.trim()
  if (!clean) return { data: null, error: 'Message content cannot be empty.' }
  if (!input.workspaceId || !input.senderId) {
    return { data: null, error: 'Workspace and sender authentication are required.' }
  }
  const hasChannel = Boolean(input.channelId)
  const hasConversation = Boolean(input.conversationId)
  if (hasChannel === hasConversation) {
    return { data: null, error: 'Specify exactly one of channelId or conversationId.' }
  }

  const expiresAt = new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000).toISOString()
  const { data, error } = await client
    .from('messages')
    .insert({
      workspace_id: input.workspaceId,
      channel_id: input.channelId ?? null,
      conversation_id: input.conversationId ?? null,
      sender_id: input.senderId,
      content: clean,
      is_temporary: true,
      expires_at: expiresAt,
    })
    .select('id, workspace_id, channel_id, conversation_id, parent_message_id, sender_id, content, is_edited, created_at')
    .single()

  if (error || !data) return { data: null, error: error?.message ?? 'Failed to send temporary message.' }
  return {
    data: {
      id: data.id as string,
      workspaceId: data.workspace_id as string,
      channelId: (data.channel_id as string | null) ?? null,
      conversationId: (data.conversation_id as string | null) ?? null,
      parentMessageId: (data.parent_message_id as string | null) ?? null,
      senderId: data.sender_id as string,
      content: data.content as string,
      isEdited: Boolean(data.is_edited),
      createdAt: data.created_at as string,
    },
    error: null,
  }
}

export async function shareMessage(
  client: SupabaseClient,
  input: {
    sourceMessageId: string
    senderId: string
    targetWorkspaceId: string
    targetChannelId?: string
    targetConversationId?: string
  }
): Promise<{ data: DirectMessageItem | null; error: string | null }> {
  if (!input.sourceMessageId || !input.senderId || !input.targetWorkspaceId) {
    return { data: null, error: 'Source message, sender, and target workspace are required.' }
  }
  const hasChannel = Boolean(input.targetChannelId)
  const hasConversation = Boolean(input.targetConversationId)
  if (hasChannel === hasConversation) {
    return { data: null, error: 'Specify exactly one of targetChannelId or targetConversationId.' }
  }

  const { data: source, error: srcErr } = await client
    .from('messages')
    .select('id, workspace_id, content')
    .eq('id', input.sourceMessageId)
    .maybeSingle()

  if (srcErr) return { data: null, error: srcErr.message }
  if (!source) return { data: null, error: 'Source message not found or not accessible.' }
  if (source.workspace_id !== input.targetWorkspaceId) {
    return { data: null, error: 'Cannot share outside this workspace.' }
  }

  const { data, error } = await client
    .from('messages')
    .insert({
      workspace_id: input.targetWorkspaceId,
      channel_id: input.targetChannelId ?? null,
      conversation_id: input.targetConversationId ?? null,
      sender_id: input.senderId,
      content: source.content as string,
      forwarded_from: source.id as string,
      is_temporary: false,
    })
    .select('id, workspace_id, channel_id, conversation_id, parent_message_id, sender_id, content, is_edited, created_at')
    .single()

  if (error || !data) return { data: null, error: error?.message ?? 'Failed to share message.' }
  return {
    data: {
      id: data.id as string,
      workspaceId: data.workspace_id as string,
      channelId: (data.channel_id as string | null) ?? null,
      conversationId: (data.conversation_id as string | null) ?? null,
      parentMessageId: (data.parent_message_id as string | null) ?? null,
      senderId: data.sender_id as string,
      content: data.content as string,
      isEdited: Boolean(data.is_edited),
      createdAt: data.created_at as string,
    },
    error: null,
  }
}

export async function getAttachmentUrl(
  client: SupabaseClient,
  attachmentId: string
): Promise<{ url: string | null; error: string | null }> {
  if (!attachmentId) return { url: null, error: 'Attachment ID is required.' }

  const { data: att, error: authErr } = await client
    .from('message_attachments')
    .select('id, file_path')
    .eq('id', attachmentId)
    .maybeSingle()

  if (authErr) return { url: null, error: authErr.message }
  if (!att?.file_path) return { url: null, error: 'Attachment not found.' }

  const { data, error } = await client.storage
    .from('chat-attachments')
    .createSignedUrl(att.file_path as string, 60)
  if (error || !data?.signedUrl) {
    return { url: null, error: error?.message ?? 'Failed to generate download link.' }
  }
  return { url: data.signedUrl, error: null }
}

export async function listConversationAttachments(
  client: SupabaseClient,
  conversationRef: { workspaceId: string; channelId?: string; conversationId?: string }
): Promise<{ data: MessageAttachmentItem[]; error: string | null }> {
  if (!conversationRef.workspaceId) {
    return { data: [], error: 'Workspace ID is required.' }
  }
  if (!conversationRef.channelId && !conversationRef.conversationId) {
    return { data: [], error: 'Channel ID or Conversation ID is required.' }
  }

  let query = client
    .from('message_attachments')
    .select('id, message_id, workspace_id, file_path, file_name, mime_type, size_bytes, messages!inner ( channel_id, conversation_id )')
    .eq('workspace_id', conversationRef.workspaceId)

  if (conversationRef.channelId) {
    query = query.eq('messages.channel_id', conversationRef.channelId)
  } else if (conversationRef.conversationId) {
    query = query.eq('messages.conversation_id', conversationRef.conversationId)
  }

  const { data, error } = await query
  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((a: Record<string, unknown>) => ({
      id: a.id as string,
      messageId: a.message_id as string,
      workspaceId: a.workspace_id as string,
      filePath: a.file_path as string,
      fileName: a.file_name as string,
      mimeType: a.mime_type as string,
      sizeBytes: Number(a.size_bytes ?? 0),
    })),
    error: null,
  }
}
