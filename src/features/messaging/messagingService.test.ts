import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  fetchConversationMessages,
  getAttachmentSignedUrl,
  MAX_ATTACHMENT_BYTES,
  sendDirectMessage,
  startDirectConversation,
  toggleMessageReaction,
  validateAttachmentFile,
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

  it('validates attachment file type and 10 MB size limit', () => {
    expect(validateAttachmentFile({ name: 'doc.pdf', type: 'application/pdf', size: 1024 })).toBeNull()
    expect(validateAttachmentFile({ name: 'bad.exe', type: 'application/x-msdownload', size: 1024 })).toContain('Unsupported file type')
    expect(validateAttachmentFile({ name: 'big.pdf', type: 'application/pdf', size: MAX_ATTACHMENT_BYTES + 1 })).toContain('10 MB')
  })

  it('toggles message reactions (insert vs delete)', async () => {
    const insertMock = vi.fn().mockResolvedValue({ error: null })
    const deleteMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnThis(),
    })
    const client = {
      from: vi.fn(() => ({ insert: insertMock, delete: deleteMock })),
    } as unknown as SupabaseClient

    const addRes = await toggleMessageReaction(client, {
      messageId: 'm1',
      userId: 'u1',
      emoji: '👍',
      hasReacted: false,
    })
    expect(addRes.error).toBeNull()
    expect(insertMock).toHaveBeenCalled()
  })

  it('generates signed URLs for authorized private attachments and blocks unauthorized paths', async () => {
    const authorizedClient = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'att-1' }, error: null }),
      })),
      storage: {
        from: vi.fn(() => ({
          createSignedUrl: vi.fn().mockResolvedValue({
            data: { signedUrl: 'https://example.supabase.co/signed/file.pdf' },
            error: null,
          }),
        })),
      },
    } as unknown as SupabaseClient

    const res = await getAttachmentSignedUrl(authorizedClient, 'ws-1/m1/file.pdf')
    expect(res.error).toBeNull()
    expect(res.url).toContain('signed/file.pdf')

    const unauthorizedClient = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      })),
    } as unknown as SupabaseClient

    const denied = await getAttachmentSignedUrl(unauthorizedClient, 'ws-other/m2/secret.pdf')
    expect(denied.url).toBeNull()
    expect(denied.error).toBe('Not authorized to access this attachment.')
  })
})
