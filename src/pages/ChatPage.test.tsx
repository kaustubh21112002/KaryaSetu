import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { ChatPage } from './ChatPage'

const mockFetchChannels = vi.fn()
const mockCreateChannel = vi.fn()
const mockFetchDms = vi.fn()
const mockStartDm = vi.fn()
const mockFetchMessages = vi.fn()
const mockSendMessage = vi.fn()
const mockSendDm = vi.fn()
const mockSendReply = vi.fn()
const mockSendTemporaryMessage = vi.fn()
const mockUpdateOwnMessage = vi.fn()
const mockDeleteOwnMessage = vi.fn()
const mockFetchMessageLocation = vi.fn()

let currentWorkspaceId = '11111111-1111-4111-8111-111111111111'
let mockIsConfigured = true

vi.mock('@/lib/supabase', () => ({
  supabase: {},
  isSupabaseConfigured: true,
}))

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'usr-1', email: 'test@karyasetu.in' },
    isConfigured: mockIsConfigured,
  }),
}))

vi.mock('@/features/workspaces/WorkspaceContext', () => ({
  useWorkspace: () => ({
    activeWorkspace: { id: currentWorkspaceId, name: 'Test Workspace', role: 'owner' },
    members: [
      { userId: 'usr-1', fullName: 'Current User', email: 'me@karyasetu.in', role: 'owner' },
      { userId: 'usr-2', fullName: 'Priya Nair', email: 'priya@karyasetu.in', role: 'member' },
    ],
  }),
}))

vi.mock('@/features/messaging/messagingService', () => ({
  fetchWorkspaceChannels: (...args: unknown[]) => mockFetchChannels(...args),
  createWorkspaceChannel: (...args: unknown[]) => mockCreateChannel(...args),
  fetchWorkspaceDirectConversations: (...args: unknown[]) => mockFetchDms(...args),
  startDirectConversation: (...args: unknown[]) => mockStartDm(...args),
  fetchConversationMessages: (...args: unknown[]) => mockFetchMessages(...args),
  ALLOWED_EXPIRY_HOURS: [1, 24, 168],
  sendTemporaryMessage: (...args: unknown[]) => mockSendTemporaryMessage(...args),
  sendChannelMessage: (...args: unknown[]) => mockSendMessage(...args),
  sendDirectMessage: (...args: unknown[]) => mockSendDm(...args),
  sendThreadReply: (...args: unknown[]) => mockSendReply(...args),
  updateOwnMessage: (...args: unknown[]) => mockUpdateOwnMessage(...args),
  deleteOwnMessage: (...args: unknown[]) => mockDeleteOwnMessage(...args),
  fetchMessageLocation: (...args: unknown[]) => mockFetchMessageLocation(...args),
  subscribeToConversationRealtime: () => () => {},
  validateAttachmentFile: () => null,
}))

describe('ChatPage channels & messaging', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    currentWorkspaceId = '11111111-1111-4111-8111-111111111111'
    mockFetchDms.mockResolvedValue({ data: [], error: null })
    mockFetchMessages.mockResolvedValue({ data: [], error: null })
  })

  it('renders error state when channel query fails (never shows demo messages)', async () => {
    mockFetchChannels.mockResolvedValue({ data: [], error: 'RLS denied channels' })

    render(<MemoryRouter><ChatPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText(/RLS denied channels/i)).toBeInTheDocument()
    })
    expect(screen.queryByText(/product-launch-q4/i)).not.toBeInTheDocument()
  })

  it('loads channels, opens Create Channel modal, validates, and creates a channel', async () => {
    mockFetchChannels.mockResolvedValue({
      data: [{ id: 'ch-1', workspaceId: currentWorkspaceId, name: 'general', description: '', isPrivate: false }],
      error: null,
    })
    mockCreateChannel.mockResolvedValue({
      data: { id: 'ch-2', workspaceId: currentWorkspaceId, name: 'engineering', description: 'Tech', isPrivate: false },
      error: null,
    })

    render(<MemoryRouter><ChatPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getAllByText('general').length).toBeGreaterThan(0)
    })

    fireEvent.click(screen.getByRole('button', { name: /Create channel/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: /Create Channel/i }))
    expect(screen.getByText(/Channel name is required/i)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Channel Name/i), { target: { value: 'engineering' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /Create Channel/i }))

    await waitFor(() => {
      expect(screen.getAllByText('engineering').length).toBeGreaterThan(0)
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('loads messages, rejects empty message, and sends a new message', async () => {
    mockFetchChannels.mockResolvedValue({
      data: [{ id: 'ch-1', workspaceId: currentWorkspaceId, name: 'general', description: '', isPrivate: false }],
      error: null,
    })
    mockFetchMessages.mockResolvedValue({
      data: [
        {
          id: 'm-1',
          workspaceId: currentWorkspaceId,
          channelId: 'ch-1',
          conversationId: null,
          senderId: 'usr-2',
          content: 'Hello team',
          isEdited: false,
          createdAt: '2026-12-05T10:00:00Z',
        },
      ],
      error: null,
    })
    mockSendMessage.mockResolvedValue({
      data: {
        id: 'm-2',
        workspaceId: currentWorkspaceId,
        channelId: 'ch-1',
        conversationId: null,
        senderId: 'usr-1',
        content: 'Shipped!',
        isEdited: false,
        createdAt: '2026-12-05T10:05:00Z',
      },
      error: null,
    })

    render(<MemoryRouter><ChatPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('Hello team')).toBeInTheDocument()
    })

    // Empty message validation
    fireEvent.click(screen.getByRole('button', { name: /Send message/i }))
    expect(screen.getByText(/Message cannot be empty/i)).toBeInTheDocument()

    // Send valid message
    fireEvent.change(screen.getByLabelText(/Message input/i), { target: { value: 'Shipped!' } })
    fireEvent.click(screen.getByRole('button', { name: /Send message/i }))

    await waitFor(() => {
      expect(screen.getByText('Shipped!')).toBeInTheDocument()
    })
  })

  it('opens New Direct Message modal, excludes current user, and starts a DM', async () => {
    mockFetchChannels.mockResolvedValue({ data: [], error: null })
    mockStartDm.mockResolvedValue({ conversationId: 'conv-1', error: null })

    render(<MemoryRouter><ChatPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /New direct message/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /New direct message/i }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Priya Nair')).toBeInTheDocument()
    expect(within(dialog).queryByText('Current User')).not.toBeInTheDocument()

    fireEvent.click(within(dialog).getByText('Priya Nair'))
    await waitFor(() => {
      expect(mockStartDm).toHaveBeenCalledWith(expect.anything(), currentWorkspaceId, 'usr-2')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  it('opens thread panel, keeps replies out of main feed, validates empty reply, sends reply, and closes', async () => {
    mockFetchChannels.mockResolvedValue({
      data: [{ id: 'ch-1', workspaceId: currentWorkspaceId, name: 'general', description: '', isPrivate: false }],
      error: null,
    })
    mockFetchMessages.mockResolvedValue({
      data: [
        {
          id: 'm-parent',
          workspaceId: currentWorkspaceId,
          channelId: 'ch-1',
          conversationId: null,
          parentMessageId: null,
          senderId: 'usr-2',
          content: 'Parent message',
          isEdited: false,
          createdAt: '2026-12-06T10:00:00Z',
        },
        {
          id: 'm-reply-1',
          workspaceId: currentWorkspaceId,
          channelId: 'ch-1',
          conversationId: null,
          parentMessageId: 'm-parent',
          senderId: 'usr-1',
          content: 'Existing reply',
          isEdited: false,
          createdAt: '2026-12-06T10:01:00Z',
        },
      ],
      error: null,
    })
    mockSendReply.mockResolvedValue({
      data: {
        id: 'm-reply-2',
        workspaceId: currentWorkspaceId,
        channelId: 'ch-1',
        conversationId: null,
        parentMessageId: 'm-parent',
        senderId: 'usr-1',
        content: 'New thread reply',
        isEdited: false,
        createdAt: '2026-12-06T10:02:00Z',
      },
      error: null,
    })

    render(<MemoryRouter><ChatPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('Parent message')).toBeInTheDocument()
    })

    // Reply count is shown and reply is NOT in main feed
    expect(screen.getByText('1 reply')).toBeInTheDocument()
    expect(screen.queryByText('Existing reply')).not.toBeInTheDocument()

    // Open thread
    fireEvent.click(screen.getByText('1 reply'))
    const threadPanel = screen.getByLabelText('Thread panel')
    expect(within(threadPanel).getByText('Existing reply')).toBeInTheDocument()

    // Empty reply validation
    fireEvent.click(within(threadPanel).getByRole('button', { name: /Send reply/i }))
    expect(within(threadPanel).getByText(/Reply cannot be empty/i)).toBeInTheDocument()

    // Send valid reply
    fireEvent.change(within(threadPanel).getByLabelText(/Thread reply input/i), {
      target: { value: 'New thread reply' },
    })
    fireEvent.click(within(threadPanel).getByRole('button', { name: /Send reply/i }))

    await waitFor(() => {
      expect(within(threadPanel).getByText('New thread reply')).toBeInTheDocument()
    })

    // Close thread
    fireEvent.click(within(threadPanel).getByRole('button', { name: /Close thread/i }))
    expect(screen.queryByLabelText('Thread panel')).not.toBeInTheDocument()
  })

  it('allows editing and deleting own messages while hiding actions on other users messages', async () => {
    mockFetchChannels.mockResolvedValue({
      data: [{ id: 'ch-1', workspaceId: currentWorkspaceId, name: 'general', description: '', isPrivate: false }],
      error: null,
    })
    mockFetchMessages.mockResolvedValue({
      data: [
        {
          id: 'm-mine',
          workspaceId: currentWorkspaceId,
          channelId: 'ch-1',
          conversationId: null,
          parentMessageId: null,
          senderId: 'usr-1',
          content: 'My original message',
          isEdited: false,
          createdAt: '2026-12-06T10:00:00Z',
        },
        {
          id: 'm-other',
          workspaceId: currentWorkspaceId,
          channelId: 'ch-1',
          conversationId: null,
          parentMessageId: null,
          senderId: 'usr-2',
          content: 'Colleague message',
          isEdited: false,
          createdAt: '2026-12-06T10:01:00Z',
        },
      ],
      error: null,
    })
    mockUpdateOwnMessage.mockResolvedValue({ error: null })
    mockDeleteOwnMessage.mockResolvedValue({ error: null })

    render(<MemoryRouter><ChatPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('My original message')).toBeInTheDocument()
    })

    // Only 1 Edit button and 1 Delete button (for usr-1's message, not usr-2's)
    expect(screen.getAllByRole('button', { name: /Edit message/i })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: /Delete message/i })).toHaveLength(1)

    // Edit own message
    fireEvent.click(screen.getByRole('button', { name: /Edit message/i }))
    fireEvent.change(screen.getByLabelText(/Edit message input/i), {
      target: { value: 'My updated message' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }))

    await waitFor(() => {
      expect(screen.getByText('My updated message')).toBeInTheDocument()
      expect(screen.getByText('(edited)')).toBeInTheDocument()
    })

    // Delete own message via confirmation dialog
    fireEvent.click(screen.getByRole('button', { name: /Delete message/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }))

    await waitFor(() => {
      expect(screen.queryByText('My updated message')).not.toBeInTheDocument()
    })
  })

  it('navigates to ?message=<uuid> and highlights the target message, or shows error if inaccessible', async () => {
    mockFetchChannels.mockResolvedValue({
      data: [{ id: 'ch-target', workspaceId: currentWorkspaceId, name: 'target-ch', description: '', isPrivate: false }],
      error: null,
    })
    mockFetchMessageLocation.mockResolvedValue({
      data: { id: '33333333-3333-4333-8333-333333333333', channelId: 'ch-target', conversationId: null, parentMessageId: null },
      error: null,
    })
    mockFetchMessages.mockResolvedValue({
      data: [
        {
          id: '33333333-3333-4333-8333-333333333333',
          workspaceId: currentWorkspaceId,
          channelId: 'ch-target',
          conversationId: null,
          parentMessageId: null,
          senderId: 'usr-1',
          content: 'Deep linked message',
          isEdited: false,
          createdAt: '2026-12-06T10:00:00Z',
        },
      ],
      error: null,
    })

    render(
      <MemoryRouter initialEntries={['/app/chat?message=33333333-3333-4333-8333-333333333333']}>
        <ChatPage />
      </MemoryRouter>
    )

    await waitFor(() => {
      const msgEl = document.querySelector('[data-message-id="33333333-3333-4333-8333-333333333333"]')
      expect(msgEl).toHaveClass('bg-amber-50')
    })

    // Inaccessible / missing message
    mockFetchMessageLocation.mockResolvedValue({
      data: null,
      error: 'Source message not found or inaccessible.',
    })
    render(
      <MemoryRouter initialEntries={['/app/chat?message=44444444-4444-4444-8444-444444444444']}>
        <ChatPage />
      </MemoryRouter>
    )
    await waitFor(() => {
      expect(screen.getByText(/Source message not found or inaccessible/i)).toBeInTheDocument()
    })
  })

  it('calls sendTemporaryMessage with expiresInHours 1 when 1-hour expiry is selected', async () => {
    mockIsConfigured = true
    mockFetchChannels.mockResolvedValue({
      data: [{ id: 'ch-1', workspaceId: currentWorkspaceId, name: 'general', description: '', isPrivate: false }],
      error: null,
    })
    mockFetchDms.mockResolvedValue({ data: [], error: null })
    mockFetchMessages.mockResolvedValue({ data: [], error: null })
    mockSendTemporaryMessage.mockResolvedValue({
      data: {
        id: 'm-temp',
        workspaceId: currentWorkspaceId,
        channelId: 'ch-1',
        conversationId: null,
        parentMessageId: null,
        senderId: 'usr-1',
        content: 'Temp note',
        isEdited: false,
        createdAt: new Date().toISOString(),
      },
      error: null,
    })

    render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByLabelText('Temporary message expiry')).toBeEnabled()
    })
    fireEvent.change(screen.getByLabelText('Temporary message expiry'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Message input'), { target: { value: 'Temp note' } })
    fireEvent.click(screen.getByLabelText('Send message'))

    await waitFor(() => {
      expect(mockSendTemporaryMessage).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ expiresInHours: 1, content: 'Temp note' })
      )
    })
    expect(mockSendMessage).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Temporary message expiry')).toHaveValue('')
  })

  it('calls sendChannelMessage and not sendTemporaryMessage when no expiry is selected', async () => {
    mockIsConfigured = true
    mockFetchChannels.mockResolvedValue({
      data: [{ id: 'ch-1', workspaceId: currentWorkspaceId, name: 'general', description: '', isPrivate: false }],
      error: null,
    })
    mockFetchDms.mockResolvedValue({ data: [], error: null })
    mockFetchMessages.mockResolvedValue({ data: [], error: null })
    mockSendMessage.mockResolvedValue({
      data: {
        id: 'm-perm',
        workspaceId: currentWorkspaceId,
        channelId: 'ch-1',
        conversationId: null,
        parentMessageId: null,
        senderId: 'usr-1',
        content: 'Regular note',
        isEdited: false,
        createdAt: new Date().toISOString(),
      },
      error: null,
    })

    render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByLabelText('Message input')).toBeEnabled()
    })
    fireEvent.change(screen.getByLabelText('Message input'), { target: { value: 'Regular note' } })
    fireEvent.click(screen.getByLabelText('Send message'))

    await waitFor(() => {
      expect(mockSendMessage).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ content: 'Regular note' })
      )
    })
    expect(mockSendTemporaryMessage).not.toHaveBeenCalled()
  })

  it('disables Files button and shows "Available after sign in." in demo mode', () => {
    mockIsConfigured = false
    render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>
    )

    expect(screen.getByRole('button', { name: 'Files' })).toBeDisabled()
    expect(screen.getAllByText('Available after sign in.').length).toBeGreaterThanOrEqual(1)
    mockIsConfigured = true
  })
})
