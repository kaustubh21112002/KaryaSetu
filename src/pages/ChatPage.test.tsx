import '@testing-library/jest-dom/vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { ChatPage } from './ChatPage'

const mockFrom = vi.fn()
const mockRemoveChannel = vi.fn()
let currentWorkspaceId = 'ws-1'

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
    })),
    removeChannel: (...args: unknown[]) => mockRemoveChannel(...args),
  },
  isSupabaseConfigured: true,
}))

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'usr-1', email: 'test@karyasetu.in' },
    isConfigured: true,
  }),
}))

vi.mock('@/features/workspaces/WorkspaceContext', () => ({
  useWorkspace: () => ({
    activeWorkspace: { id: currentWorkspaceId, name: `Workspace ${currentWorkspaceId}`, role: 'owner' },
    members: [],
  }),
}))

describe('ChatPage states & workspace isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    currentWorkspaceId = 'ws-1'
  })

  it('renders error state when channel query fails (never shows demo messages)', async () => {
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: null, error: { message: 'RLS denied channels' } }),
    })

    render(<ChatPage />)
    await waitFor(() => {
      expect(screen.getByText(/RLS denied channels/i)).toBeInTheDocument()
    })
    expect(screen.queryByText(/product-launch-q4/i)).not.toBeInTheDocument()
  })

  it('reloads channels when activeWorkspace.id changes', async () => {
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({
        data: [{ id: 'ch-1', name: 'general', description: '', is_private: false }],
        error: null,
      }),
    })

    const { rerender } = render(<ChatPage />)
    await waitFor(() => {
      expect(screen.getAllByText('general').length).toBeGreaterThan(0)
    })

    currentWorkspaceId = 'ws-2'
    rerender(<ChatPage />)
    await waitFor(() => {
      expect(mockFrom).toHaveBeenCalledWith('channels')
    })
  })
})
