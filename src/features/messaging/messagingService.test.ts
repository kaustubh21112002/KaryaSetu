import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  fetchConversationMessages,
  sendDirectMessage,
  startDirectConversation,
} from './messagingService'

function createMockClient(overrides: Record<string, unknown> = {}) {
  return {
    from: vi.fn(() => overrides),
    rpc: vi.fn(),
  } as unknown as SupabaseClient
}

describe('messagingService', () => {
  it('rejects empty message content', async () => {
    const client = createMockClient()
    const res = await sendDirectMessage(client, {
      workspaceId: 'ws-1',
      conversationId: 'conv-1',
      senderId: 'usr-1',
      content: '   ',
    })
    expect(res.error).toBe('Message content cannot be empty.')
  })

  it('requires workspaceId and target for fetching messages', async () => {
    const client = createMockClient()
    const res1 = await fetchConversationMessages(client, '', { conversationId: 'c1' })
    const res2 = await fetchConversationMessages(client, 'ws-1', {})
    expect(res1.error).toBe('Workspace ID is required.')
    expect(res2.error).toBe('Channel ID or Conversation ID is required.')
  })

  it('requires workspaceId and otherUserId to start a direct conversation', async () => {
    const client = createMockClient()
    const res = await startDirectConversation(client, '', 'usr-2')
    expect(res.conversationId).toBeNull()
    expect(res.error).toBe('Workspace ID and target user ID are required.')
  })

  it('propagates RLS errors cleanly when fetching messages fails', async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: null, error: { message: 'RLS blocked conversation' } }),
    }
    const client = createMockClient(chain)
    const res = await fetchConversationMessages(client, 'ws-1', { conversationId: 'conv-other' })
    expect(res.data).toEqual([])
    expect(res.error).toBe('RLS blocked conversation')
  })
})
