import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AttachmentButton, ConversationAttachments, TemporaryMessageControl } from './index'

const mockListConversationAttachments = vi.fn()
const mockGetAttachmentUrl = vi.fn()

vi.mock('@/features/messaging/messagingService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/messaging/messagingService')>()
  return {
    ...actual,
    listConversationAttachments: (...args: unknown[]) => mockListConversationAttachments(...args),
    getAttachmentUrl: (...args: unknown[]) => mockGetAttachmentUrl(...args),
  }
})

const mockClient = {} as SupabaseClient

describe('chat-extras UI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(window, 'open').mockImplementation(() => null)
  })

  it('shows "Available after sign in." when controls are disabled in demo mode', () => {
    render(
      <div>
        <TemporaryMessageControl value={null} onChange={() => {}} disabled />
        <AttachmentButton client={null} workspaceId="ws-1" messageId="m-1" disabled />
        <ConversationAttachments client={null} workspaceId="ws-1" channelId="ch-1" disabled />
      </div>
    )

    expect(screen.getAllByText(/Available after sign in\./i).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('button', { name: /Attach/i })).toBeDisabled()
  })

  it('does not call getAttachmentUrl until the Download button is clicked', async () => {
    mockListConversationAttachments.mockResolvedValue({
      data: [
        {
          id: 'att-1',
          messageId: 'm-1',
          workspaceId: 'ws-1',
          filePath: 'ws-1/m-1/invoice.pdf',
          fileName: 'invoice.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
        },
      ],
      error: null,
    })
    mockGetAttachmentUrl.mockResolvedValue({
      url: 'https://example.com/signed-url',
      error: null,
    })

    render(
      <ConversationAttachments client={mockClient} workspaceId="ws-1" channelId="ch-1" />
    )

    const downloadBtn = await screen.findByRole('button', { name: /invoice\.pdf/i })
    expect(mockGetAttachmentUrl).not.toHaveBeenCalled()

    fireEvent.click(downloadBtn)
    await waitFor(() => {
      expect(mockGetAttachmentUrl).toHaveBeenCalledWith(mockClient, 'att-1')
    })
    expect(window.open).toHaveBeenCalledWith(
      'https://example.com/signed-url',
      '_blank',
      'noopener,noreferrer'
    )
  })
})
